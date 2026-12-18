import { randomUUID } from 'node:crypto';
import * as nodeFs from 'node:fs/promises';
import path from 'node:path';

import { defaultSettings, maxSettingsBytes, normalizeSettings, readSettings, type SettingsDocument, type SettingsResponse } from '../../src/settings';

/** The file operations the store uses; tests pass a wrapper to simulate failures. */
export type SettingsFileSystem = Pick<typeof nodeFs, 'access' | 'mkdir' | 'open' | 'readFile' | 'rename' | 'rm'>;

export type SettingsStore = {
  /** The current settings and storage status. Never rejects: a missing or broken file gives defaults. */
  read: () => Promise<SettingsResponse>;
  /**
   * Saves a validated document (call `validateSettings` first). Writes are serialised and atomic
   * (temp file, fsync, rename). Rejects with `SettingsStorageError` when `dataDir` is not writable.
   */
  write: (settings: SettingsDocument) => Promise<SettingsResponse>;
};

/** Saving failed because the data directory cannot be written. The message is safe to show. */
export class SettingsStorageError extends Error {
  constructor(options?: { cause?: unknown }) {
    super("Settings can't be saved on this server: its data directory (DATA_DIR) is not writable.", options);
    this.name = 'SettingsStorageError';
  }
}

type State = {
  settings: SettingsDocument;
  persisted: boolean;
  recovered: boolean;
  writable: boolean;
};

export const settingsFileName = 'settings.json';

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

  /** Moves an unreadable file aside so the next save does not overwrite the only copy. */
  const keepBadFile = async (reason: string): Promise<void> => {
    console.warn(`Settings file is unreadable (${reason}); using defaults and keeping it as ${settingsFileName}.bak`);
    try {
      await fs.rename(file, `${file}.bak`);
    } catch (error) {
      console.warn(`Could not keep the unreadable settings file: ${errorCode(error) ?? 'unknown error'}`);
    }
  };

  const load = async (): Promise<State> => {
    const writable = await isWritable();
    let text: string;
    try {
      text = await fs.readFile(file, 'utf8');
    } catch (error) {
      if (errorCode(error) !== 'ENOENT') {
        console.warn(`Settings file could not be read: ${errorCode(error) ?? 'unknown error'}; using defaults`);
      }
      return { settings: defaultSettings(), persisted: false, recovered: false, writable };
    }

    let reason: string;
    if (Buffer.byteLength(text) > maxSettingsBytes) {
      reason = 'too large';
    } else {
      try {
        const result = readSettings(JSON.parse(text));
        if (result.ok) {
          return { settings: result.settings, persisted: true, recovered: false, writable };
        }
        reason = result.error;
      } catch {
        reason = 'not valid JSON';
      }
    }

    await keepBadFile(reason);
    return { settings: defaultSettings(), persisted: false, recovered: true, writable };
  };

  const current = (): Promise<State> => {
    state ??= load();
    return state;
  };

  const toResponse = ({ settings, persisted, recovered, writable }: State): SettingsResponse => ({
    settings,
    storage: { writable, persisted, recovered }
  });

  const save = async (settings: SettingsDocument): Promise<SettingsResponse> => {
    const previous = await current();
    const next = normalizeSettings(settings);
    const temp = path.join(dataDir, `.${settingsFileName}.${randomUUID()}.tmp`);

    try {
      await fs.mkdir(dataDir, { recursive: true });
      const handle = await fs.open(temp, 'wx', 0o600);
      try {
        await handle.writeFile(`${JSON.stringify(next, null, 2)}\n`, 'utf8');
        await handle.sync();
      } finally {
        await handle.close();
      }
      await fs.rename(temp, file);
    } catch (error) {
      await fs.rm(temp, { force: true }).catch(() => undefined);
      console.error(`Settings could not be saved: ${errorCode(error) ?? 'unknown error'}`);
      state = Promise.resolve({ ...previous, writable: false });
      throw new SettingsStorageError({ cause: error });
    }

    const saved: State = { settings: next, persisted: true, recovered: false, writable: true };
    state = Promise.resolve(saved);
    return toResponse(saved);
  };

  return {
    read: async () => toResponse(await current()),
    write: (settings) => {
      const run = queue.then(() => save(settings));
      queue = run.catch(() => undefined);
      return run;
    }
  };
};
