import { createHash, randomUUID } from 'node:crypto';
import * as nodeFs from 'node:fs/promises';
import path from 'node:path';

import { defaultSettings, maxSettingsFileBytes, normalizeSettings, readSettings, type SettingsDocument, type SettingsResponse } from '../../src/settings';

/** The file operations the store uses; tests pass a wrapper to simulate failures. */
export type SettingsFileSystem = Pick<typeof nodeFs, 'access' | 'mkdir' | 'open' | 'readdir' | 'readFile' | 'rename' | 'rm'>;

export type SettingsStore = {
  /** The current settings and storage status. Never rejects: a missing or broken file gives defaults. */
  read: () => Promise<SettingsResponse>;
  /**
   * Saves a validated document (call `validateSettings` first). Writes are serialised and atomic
   * (temp file, fsync, rename). Rejects with `SettingsStorageError` when the file cannot be saved,
   * and with `SettingsConflictError` when `ifMatch` is given and is not the current ETag.
   */
  write: (settings: SettingsDocument, options?: { ifMatch?: string }) => Promise<SettingsResponse>;
};

/** The ETag of a settings document: a hash of its JSON, quoted. */
export const settingsEtag = (settings: SettingsDocument): string =>
  `"${createHash('sha256').update(JSON.stringify(settings)).digest('base64url').slice(0, 27)}"`;

/** True when an `If-Match` value (`*`, one ETag or a list, weak or strong) matches `etag`. */
export const etagMatches = (ifMatch: string, etag: string): boolean =>
  ifMatch
    .split(',')
    .map((value) => value.trim().replace(/^W\//, ''))
    .some((value) => value === '*' || value === etag);

/** The settings changed since the ETag the client sent. Carries the current settings. */
export class SettingsConflictError extends Error {
  constructor(readonly current: SettingsResponse) {
    super('Settings changed on another device.');
    this.name = 'SettingsConflictError';
  }
}

/** Saving failed, for example because the data directory cannot be written. The message is safe to show. */
export class SettingsStorageError extends Error {
  constructor(options?: { cause?: unknown }) {
    super("Settings can't be saved on this server. Check that its data directory (DATA_DIR) is writable and not full.", options);
    this.name = 'SettingsStorageError';
  }
}

type State = {
  settings: SettingsDocument;
  persisted: boolean;
  recovered: boolean;
  /** `settings.json` holds something that could not be read or kept yet; a save must keep it first. */
  unkept: boolean;
};

export const settingsFileName = 'settings.json';
/** How many backups of unreadable settings files are kept (`settings.json.<time>.bak`). */
export const maxSettingsBackups = 5;
const backupPattern = /^settings\.json\..+\.bak$/;

const errorCode = (error: unknown): string | undefined =>
  typeof error === 'object' && error !== null && 'code' in error ? String((error as { code: unknown }).code) : undefined;

export const createSettingsStore = ({
  dataDir,
  fs = nodeFs
}: {
  /** Absolute directory for `settings.json`; created when missing. */
  dataDir: string;
  fs?: SettingsFileSystem;
}): SettingsStore => {
  const file = path.join(dataDir, settingsFileName);
  let state: Promise<State> | undefined;
  let queue: Promise<unknown> = Promise.resolve();

  const isWritable = async (): Promise<boolean> => {
    try {
      await fs.mkdir(dataDir, { recursive: true });
      await fs.access(dataDir, nodeFs.constants.W_OK);
      return true;
    } catch {
      return false;
    }
  };

  /**
   * Moves an unreadable file aside (`settings.json.<time>.bak`) so the next save does not overwrite
   * the only copy, and keeps only the newest `maxSettingsBackups` backups. Returns the
   * backup's path, or `undefined` when there was no file. Rejects when the file could not be moved.
   */
  const keepBadFile = async (reason: string): Promise<string | undefined> => {
    const backup = `${settingsFileName}.${new Date().toISOString().replace(/[:.]/g, '-')}.bak`;
    console.warn(`Settings file is unreadable (${reason}); keeping it as ${backup}`);
    try {
      await fs.rename(file, path.join(dataDir, backup));
    } catch (error) {
      if (errorCode(error) === 'ENOENT') {
        return undefined;
      }
      console.warn(`Could not keep the unreadable settings file: ${errorCode(error) ?? 'unknown error'}`);
      throw error;
    }
    try {
      const backups = (await fs.readdir(dataDir)).filter((name) => backupPattern.test(name) && name !== backup).sort();
      // The new backup always stays, even when a wrong clock makes it look like the oldest.
      for (const old of backups.slice(0, 1 - maxSettingsBackups)) {
        await fs.rm(path.join(dataDir, old), { force: true });
      }
    } catch (error) {
      console.warn(`Could not remove old settings backups: ${errorCode(error) ?? 'unknown error'}`);
    }
    return path.join(dataDir, backup);
  };

  const load = async (): Promise<State> => {
    let text: string;
    try {
      text = await fs.readFile(file, 'utf8');
    } catch (error) {
      const missing = errorCode(error) === 'ENOENT';
      if (!missing) {
        // Left in place, because the cause may pass; `save` tries again and keeps it if it must.
        console.warn(`Settings file could not be read: ${errorCode(error) ?? 'unknown error'}; using defaults`);
      }
      return { settings: defaultSettings(), persisted: false, recovered: false, unkept: !missing };
    }

    let reason: string;
    // Not the limit for saving: whatever was saved must load again.
    if (Buffer.byteLength(text) > maxSettingsFileBytes) {
      reason = 'too large';
    } else {
      try {
        // `readSettings` rejects deep nesting before anything recursive runs on it.
        const result = readSettings(JSON.parse(text), maxSettingsFileBytes);
        if (result.ok) {
          return { settings: result.settings, persisted: true, recovered: false, unkept: false };
        }
        reason = result.error;
      } catch {
        reason = 'not valid JSON';
      }
    }

    const kept = await keepBadFile(reason).then(
      () => true,
      () => false
    );
    return { settings: defaultSettings(), persisted: false, recovered: kept, unkept: !kept };
  };

  const current = (): Promise<State> => {
    state ??= load();
    return state;
  };

  /** Checks `writable` every time, so a full disk or a missing volume does not turn saving off for good. */
  const toResponse = async ({ settings, persisted, recovered }: State): Promise<SettingsResponse> => ({
    settings,
    storage: { writable: await isWritable(), persisted, recovered }
  });

  const save = async (settings: SettingsDocument, ifMatch: string | undefined): Promise<SettingsResponse> => {
    const known = await current();
    if (known.unkept || (!known.persisted && !known.recovered)) {
      // The file may be readable, or its volume mounted, by now; then its settings count, not the defaults.
      state = load();
    }
    const previous = await current();
    if (ifMatch !== undefined && !etagMatches(ifMatch, settingsEtag(previous.settings))) {
      throw new SettingsConflictError(await toResponse(previous));
    }
    const next = normalizeSettings(settings);
    const temp = path.join(dataDir, `.${settingsFileName}.${randomUUID()}.tmp`);
    let backup: string | undefined;

    try {
      await fs.mkdir(dataDir, { recursive: true });
      const handle = await fs.open(temp, 'wx', 0o600);
      try {
        await handle.writeFile(`${JSON.stringify(next, null, 2)}\n`, 'utf8');
        await handle.sync();
      } finally {
        await handle.close();
      }
      if (previous.unkept) {
        backup = await keepBadFile('could not be read');
      }
      await fs.rename(temp, file);
    } catch (error) {
      await fs.rm(temp, { force: true }).catch(() => undefined);
      if (backup) {
        // Nothing replaced the file, so put it back.
        await fs.rename(backup, file).catch(() => undefined);
      }
      console.error(`Settings could not be saved: ${errorCode(error) ?? 'unknown error'}`);
      throw new SettingsStorageError({ cause: error });
    }

    const saved: State = { settings: next, persisted: true, recovered: false, unkept: false };
    state = Promise.resolve(saved);
    return toResponse(saved);
  };

  return {
    read: async () => toResponse(await current()),
    write: (settings, options = {}) => {
      // The ETag check runs inside the queue, so it sees every earlier write.
      const run = queue.then(() => save(settings, options.ifMatch));
      queue = run.catch(() => undefined);
      return run;
    }
  };
};
