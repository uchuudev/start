import { chmod, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import * as nodeFs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { defaultSettings, moveCard, setCardVisible, type SettingsDocument } from '../../../src/settings';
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
    ['too large', JSON.stringify({ version: 1, cards: [], pad: 'x'.repeat(70 * 1024) })],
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
    expect((await failing.read()).storage.writable).toBe(false);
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
