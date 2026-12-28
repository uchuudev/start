import { chmod, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import * as nodeFs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  defaultSettings,
  maxSettingsBytes,
  moveCard,
  setCardVisible,
  settingsByteLength,
  validateSettings,
  type SettingsDocument
} from '../../../src/settings';
import { createSettingsStore, etagMatches, SettingsConflictError, settingsEtag, SettingsStorageError, type SettingsFileSystem } from '../store';

let dataDir: string;

beforeEach(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), 'start-settings-'));
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(async () => {
  await chmod(dataDir, 0o700).catch(() => undefined);
  await rm(dataDir, { recursive: true, force: true });
});

const settingsFile = (): string => path.join(dataDir, 'settings.json');
const hidden = (id: 'wanikani' | 'coolify'): SettingsDocument => setCardVisible(defaultSettings(), id, false);
const backups = async (): Promise<string[]> => (await readdir(dataDir)).filter((name) => /^settings\.json\..+\.bak$/.test(name)).sort();
const readBackup = async (): Promise<string> => {
  const [name] = await backups();
  return readFile(path.join(dataDir, name ?? 'missing'), 'utf8');
};
const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;

describe('settings store', () => {
  it('starts with defaults when there is no file, and creates DATA_DIR', async () => {
    const nested = path.join(dataDir, 'a', 'b');
    const store = createSettingsStore({ dataDir: nested });
    await expect(store.read()).resolves.toEqual({
      settings: defaultSettings(),
      storage: { writable: true, persisted: false, recovered: false }
    });
    await expect(readdir(nested)).resolves.toEqual([]);
  });

  it('writes the document as JSON and reads it back in a new store', async () => {
    const store = createSettingsStore({ dataDir });
    const saved = await store.write(hidden('wanikani'));
    expect(saved.storage).toEqual({ writable: true, persisted: true, recovered: false });

    expect(JSON.parse(await readFile(settingsFile(), 'utf8'))).toEqual(hidden('wanikani'));
    await expect(createSettingsStore({ dataDir }).read()).resolves.toEqual(saved);
    // Only the settings file is left: temp files are renamed into place.
    expect(await readdir(dataDir)).toEqual(['settings.json']);
  });

  it.each([
    ['a long list', (count: number): unknown => Array<number>(count).fill(1)],
    // What indentation makes largest: tiny lists at the deepest level allowed.
    ['deeply nested lists', (count: number): unknown => [[[Array(count).fill([[[1]]])]]]]
  ])('loads whatever could be saved, up to the size limit: %s', async (_label, value) => {
    const document = (count: number): SettingsDocument => ({ version: 1, cards: [{ id: 'custom', visible: true, options: { value: value(count) } }] });
    let count = 1;
    for (let step = 2 ** 16; step >= 1; step /= 2) {
      count += settingsByteLength(document(count + step)) <= maxSettingsBytes ? step : 0;
    }
    const largest = validateSettings(document(count));
    if (!largest.ok) {
      throw new Error(largest.error);
    }
    expect(settingsByteLength(largest.settings)).toBeGreaterThan(maxSettingsBytes - 10);

    const saved = await createSettingsStore({ dataDir }).write(largest.settings);
    await expect(createSettingsStore({ dataDir }).read()).resolves.toEqual(saved);
    expect(await readdir(dataDir)).toEqual(['settings.json']);
  });

  it('migrates an older file on read', async () => {
    await writeFile(settingsFile(), JSON.stringify({ theme: 'dark', hiddenCards: ['coolify'] }));
    const { settings, storage } = await createSettingsStore({ dataDir }).read();
    expect(settings).toEqual(hidden('coolify'));
    expect(storage.persisted).toBe(true);
  });

  it.each([
    ['not JSON', '{"version": 1, "cards": ['],
    ['invalid', JSON.stringify({ version: 1, cards: [{ id: 'time', visible: 'maybe' }] })],
    ['from a newer version', JSON.stringify({ version: 9, cards: [] })],
    ['too large', JSON.stringify({ version: 1, cards: [], pad: 'x'.repeat(3 * 1024 * 1024) })],
    // The review repro (about 40 KB); JSON.stringify of it would overflow the stack, so it is built as text.
    ['nested 20000 levels deep', `{"version":1,"cards":[{"id":"retired","visible":true,"options":{"x":${'['.repeat(20_000)}${']'.repeat(20_000)}}}]}`]
  ])('recovers from a file that is %s: defaults, and the bad file kept as a timestamped .bak', async (_, content) => {
    await writeFile(settingsFile(), content);
    const store = createSettingsStore({ dataDir });

    await expect(store.read()).resolves.toEqual({
      settings: defaultSettings(),
      storage: { writable: true, persisted: false, recovered: true }
    });
    await expect(readBackup()).resolves.toBe(content);

    // The next save writes a fresh file and leaves the backup alone.
    await store.write(hidden('wanikani'));
    expect((await store.read()).storage).toEqual({ writable: true, persisted: true, recovered: false });
    await expect(readBackup()).resolves.toBe(content);
  });

  it('keeps every unreadable file under its own name, at most 5', async () => {
    for (let index = 0; index < 7; index += 1) {
      await writeFile(settingsFile(), `bad ${index}`);
      await createSettingsStore({ dataDir }).read();
      // Backups are named by time (milliseconds).
      await new Promise((resolve) => setTimeout(resolve, 3));
    }
    const names = await backups();
    expect(names).toHaveLength(5);
    const contents = await Promise.all(names.map((name) => readFile(path.join(dataDir, name), 'utf8')));
    expect(contents).toEqual(['bad 2', 'bad 3', 'bad 4', 'bad 5', 'bad 6']);
  });

  it('never removes the backup it just made, even when older ones have later dates', async () => {
    for (let index = 0; index < 5; index += 1) {
      await writeFile(path.join(dataDir, `settings.json.2999-01-0${index + 1}.bak`), 'later');
    }
    await writeFile(settingsFile(), 'bad');
    await createSettingsStore({ dataDir }).read();
    expect(await backups()).toHaveLength(5);
    await expect(readBackup()).resolves.toBe('bad');
  });

  it('does not overwrite settings that appear after the first read (a volume mounted late)', async () => {
    const store = createSettingsStore({ dataDir });
    const shown = await store.read();
    await writeFile(settingsFile(), JSON.stringify(hidden('wanikani')));

    const conflict = await store.write(hidden('coolify'), { ifMatch: settingsEtag(shown.settings) }).catch((caught: unknown) => caught);
    expect(conflict).toBeInstanceOf(SettingsConflictError);
    expect((conflict as SettingsConflictError).current.settings).toEqual(hidden('wanikani'));
    expect(JSON.parse(await readFile(settingsFile(), 'utf8'))).toEqual(hidden('wanikani'));
  });

  it('writes only when If-Match is the current ETag', async () => {
    const store = createSettingsStore({ dataDir });
    const first = await store.read();
    const etag = settingsEtag(first.settings);

    await store.write(hidden('wanikani'), { ifMatch: etag });
    const conflict = await store.write(hidden('coolify'), { ifMatch: etag }).catch((caught: unknown) => caught);
    expect(conflict).toBeInstanceOf(SettingsConflictError);
    expect((conflict as SettingsConflictError).current.settings).toEqual(hidden('wanikani'));
    expect((await store.read()).settings).toEqual(hidden('wanikani'));

    await store.write(hidden('coolify'), { ifMatch: settingsEtag(hidden('wanikani')) });
    await store.write(defaultSettings());
    expect((await store.read()).settings).toEqual(defaultSettings());
  });

  it('compares If-Match values like HTTP: lists, weak tags and *', () => {
    expect(etagMatches('"a"', '"a"')).toBe(true);
    expect(etagMatches('W/"a"', '"a"')).toBe(true);
    expect(etagMatches('"b", "a"', '"a"')).toBe(true);
    expect(etagMatches('*', '"a"')).toBe(true);
    expect(etagMatches('"b"', '"a"')).toBe(false);
  });

  it('keeps the old file when a write fails half way (atomic write)', async () => {
    const store = createSettingsStore({ dataDir });
    await store.write(hidden('wanikani'));

    const failingFs: SettingsFileSystem = {
      ...nodeFs,
      rename: async () => {
        throw Object.assign(new Error('disk full'), { code: 'ENOSPC' });
      }
    };
    const failing = createSettingsStore({ dataDir, fs: failingFs });
    await expect(failing.write(hidden('coolify'))).rejects.toBeInstanceOf(SettingsStorageError);

    expect(JSON.parse(await readFile(settingsFile(), 'utf8'))).toEqual(hidden('wanikani'));
    expect(await readdir(dataDir)).toEqual(['settings.json']);
  });

  it('saves again after a failed save, without a restart', async () => {
    let full = true;
    const fs: SettingsFileSystem = {
      ...nodeFs,
      rename: async (from, to) => {
        if (full) {
          throw Object.assign(new Error('disk full'), { code: 'ENOSPC' });
        }
        return nodeFs.rename(from, to);
      }
    };
    const store = createSettingsStore({ dataDir, fs });
    await expect(store.write(hidden('wanikani'))).rejects.toBeInstanceOf(SettingsStorageError);
    // The page turns changes off while `writable` is false, so it must not stay false.
    expect((await store.read()).storage).toEqual({ writable: true, persisted: false, recovered: false });

    full = false;
    await expect(store.write(hidden('coolify'))).resolves.toMatchObject({ storage: { writable: true, persisted: true } });
    expect(JSON.parse(await readFile(settingsFile(), 'utf8'))).toEqual(hidden('coolify'));
  });

  it('reports an unwritable directory only while it is unwritable', async () => {
    let writable = false;
    const fs: SettingsFileSystem = {
      ...nodeFs,
      access: async () => {
        if (!writable) {
          throw Object.assign(new Error('read-only'), { code: 'EROFS' });
        }
      }
    };
    const store = createSettingsStore({ dataDir, fs });
    expect((await store.read()).storage.writable).toBe(false);
    writable = true;
    expect((await store.read()).storage.writable).toBe(true);
  });

  describe('when the settings file cannot be read', () => {
    /** Reading fails until `readable` is set; `renamable` false makes keeping a copy fail too. */
    const brokenFs = (state: { readable: boolean; renamable: boolean }): SettingsFileSystem => ({
      ...nodeFs,
      readFile: (async (...args: Parameters<typeof nodeFs.readFile>) => {
        if (!state.readable) {
          throw Object.assign(new Error('input/output error'), { code: 'EIO' });
        }
        return nodeFs.readFile(...args);
      }) as typeof nodeFs.readFile,
      rename: async (from, to) => {
        if (!state.renamable && String(from) === settingsFile()) {
          throw Object.assign(new Error('not permitted'), { code: 'EPERM' });
        }
        return nodeFs.rename(from, to);
      }
    });
    const original = `${JSON.stringify(hidden('wanikani'))}\n`;

    it('keeps a copy before the next save replaces it', async () => {
      await writeFile(settingsFile(), original);
      const store = createSettingsStore({ dataDir, fs: brokenFs({ readable: false, renamable: true }) });
      expect((await store.read()).settings).toEqual(defaultSettings());
      // Reading alone leaves the file where it is.
      expect(await readdir(dataDir)).toEqual(['settings.json']);

      await store.write(hidden('coolify'));
      await expect(readBackup()).resolves.toBe(original);
      expect(JSON.parse(await readFile(settingsFile(), 'utf8'))).toEqual(hidden('coolify'));

      await store.write(defaultSettings());
      expect(await backups()).toHaveLength(1);
    });

    it.each([
      ['unreadable', original, false],
      ['invalid', 'not JSON', true]
    ])('refuses to save over an %s file it cannot keep', async (_, content, readable) => {
      await writeFile(settingsFile(), content);
      const state = { readable, renamable: false };
      const store = createSettingsStore({ dataDir, fs: brokenFs(state) });
      expect((await store.read()).storage.recovered).toBe(false);
      await expect(store.write(hidden('coolify'))).rejects.toBeInstanceOf(SettingsStorageError);
      await expect(readFile(settingsFile(), 'utf8')).resolves.toBe(content);
      expect(await readdir(dataDir)).toEqual(['settings.json']);

      state.renamable = true;
      await store.write(hidden('coolify'));
      await expect(readBackup()).resolves.toBe(content);
    });

    it('puts the file back when the save fails after keeping it', async () => {
      await writeFile(settingsFile(), original);
      const base = brokenFs({ readable: false, renamable: true });
      const fs: SettingsFileSystem = {
        ...base,
        rename: async (from, to) => {
          if (String(from).endsWith('.tmp')) {
            throw Object.assign(new Error('disk full'), { code: 'ENOSPC' });
          }
          return base.rename(from, to);
        }
      };
      await expect(createSettingsStore({ dataDir, fs }).write(hidden('coolify'))).rejects.toBeInstanceOf(SettingsStorageError);
      expect(await readdir(dataDir)).toEqual(['settings.json']);
      await expect(readFile(settingsFile(), 'utf8')).resolves.toBe(original);
    });

    it('uses the file again when it is readable by the next save', async () => {
      await writeFile(settingsFile(), original);
      const state = { readable: false, renamable: true };
      const store = createSettingsStore({ dataDir, fs: brokenFs(state) });
      const shown = await store.read();
      state.readable = true;

      const conflict = await store.write(hidden('coolify'), { ifMatch: settingsEtag(shown.settings) }).catch((caught: unknown) => caught);
      expect(conflict).toBeInstanceOf(SettingsConflictError);
      expect((conflict as SettingsConflictError).current.settings).toEqual(hidden('wanikani'));
      await expect(readFile(settingsFile(), 'utf8')).resolves.toBe(original);
      expect(await backups()).toEqual([]);
    });
  });

  it.skipIf(isRoot)('reports an unwritable DATA_DIR on read and refuses to save', async () => {
    await chmod(dataDir, 0o500);
    const store = createSettingsStore({ dataDir });

    await expect(store.read()).resolves.toMatchObject({ storage: { writable: false, persisted: false } });
    const error = await store.write(hidden('coolify')).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(SettingsStorageError);
    expect((error as Error).message).toMatch(/can't be saved on this server/);
    expect((error as Error).message).not.toContain(dataDir);
  });

  it('serialises concurrent writes: the last one wins and the file is always whole', async () => {
    const store = createSettingsStore({ dataDir });
    let settings = defaultSettings();
    const writes: Array<Promise<unknown>> = [];
    for (let index = 0; index < 10; index += 1) {
      settings = moveCard(settings, index % 2 ? 'server' : 'coolify', 0);
      writes.push(store.write(settings));
    }
    await Promise.all(writes);

    expect(JSON.parse(await readFile(settingsFile(), 'utf8'))).toEqual(settings);
    expect((await store.read()).settings).toEqual(settings);
    expect(await readdir(dataDir)).toEqual(['settings.json']);
  });

  it('keeps entries of unknown cards and appends new cards', async () => {
    await writeFile(settingsFile(), JSON.stringify({ version: 1, cards: [{ id: 'retired', visible: true }, { id: 'coolify', visible: false }] }));
    const store = createSettingsStore({ dataDir });
    const { settings } = await store.read();
    expect(settings.cards.slice(0, 3)).toEqual([
      { id: 'retired', visible: true },
      { id: 'coolify', visible: false },
      { id: 'time', visible: true }
    ]);

    await store.write(setCardVisible(settings, 'time', false));
    expect(JSON.parse(await readFile(settingsFile(), 'utf8')).cards[0]).toEqual({ id: 'retired', visible: true });
  });
});
