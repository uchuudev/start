import { describe, expect, it, vi } from 'vitest';

import { SettingsRequestError, type SettingsReply } from '@/lib/settings-api';
import { defaultSettings, setCardVisible, type SettingsDocument } from '@/settings';

import { conflictMessage, createSettingsSync, type SettingsApi } from './settings-sync';

const storage = { writable: true, persisted: true, recovered: false };
const reply = (settings: SettingsDocument, etag = '"e1"'): SettingsReply => ({ settings, storage, etag });
const hidden = (id: 'wanikani' | 'coolify', base = defaultSettings()): SettingsDocument => setCardVisible(base, id, false);

/** A promise with its resolve and reject, to control when a request answers. */
const deferred = <T>(): { promise: Promise<T>; resolve: (value: T) => void; reject: (error: unknown) => void } => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const api = (overrides: Partial<SettingsApi> = {}): SettingsApi & { put: ReturnType<typeof vi.fn> } => {
  const put = vi.fn(async (settings: SettingsDocument) => reply(settings, '"e2"'));
  return { fetchSettings: async () => reply(hidden('coolify')), putSettings: put, put, ...overrides };
};

describe('createSettingsSync', () => {
  it('never writes before the first load worked (a failed load must not wipe the server)', async () => {
    const client = api({ fetchSettings: async () => Promise.reject(new SettingsRequestError('The server could not be reached.', 0)) });
    const sync = createSettingsSync(client);

    // Still loading.
    await expect(sync.update((current) => hidden('wanikani', current))).resolves.toBe(false);
    await sync.reload();
    expect(sync.getState().status).toBe('error');
    expect(sync.getState().error).toMatch(/could not be reached/);
    await expect(sync.update(() => defaultSettings())).resolves.toBe(false);
    await expect(sync.update((current) => hidden('wanikani', current))).resolves.toBe(false);
    expect(client.put).not.toHaveBeenCalled();
    expect(sync.getState().settings).toEqual(defaultSettings());
  });

  it('works after a retry succeeds, and clears the load error', async () => {
    const fetchSettings = vi
      .fn<SettingsApi['fetchSettings']>()
      .mockRejectedValueOnce(new SettingsRequestError('down', 0))
      .mockResolvedValue(reply(hidden('coolify')));
    const client = api({ fetchSettings });
    const sync = createSettingsSync(client);

    await sync.reload();
    await sync.reload();
    expect(sync.getState()).toMatchObject({ status: 'ready', error: null, settings: hidden('coolify') });
    await expect(sync.update((current) => hidden('wanikani', current))).resolves.toBe(true);
    expect(client.put).toHaveBeenCalledWith(hidden('wanikani', hidden('coolify')), '"e1"');
  });

  it('drops a reload GET that started before a save finished', async () => {
    const slowGet = deferred<SettingsReply>();
    const fetchSettings = vi.fn<SettingsApi['fetchSettings']>().mockResolvedValueOnce(reply(defaultSettings())).mockReturnValueOnce(slowGet.promise);
    const sync = createSettingsSync(api({ fetchSettings }));
    await sync.reload();

    // Focus reload starts, then the user saves; the save finishes before the GET answers.
    const reload = sync.reload();
    await expect(sync.update((current) => hidden('wanikani', current))).resolves.toBe(true);
    slowGet.resolve(reply(defaultSettings()));
    await reload;

    expect(sync.getState().settings).toEqual(hidden('wanikani'));
    expect(sync.getState().saved).toEqual(hidden('wanikani'));
  });

  it('applies a reload when no save happened meanwhile', async () => {
    const fetchSettings = vi.fn<SettingsApi['fetchSettings']>().mockResolvedValueOnce(reply(defaultSettings())).mockResolvedValueOnce(reply(hidden('coolify'), '"e9"'));
    const client = api({ fetchSettings });
    const sync = createSettingsSync(client);
    await sync.reload();
    await sync.reload();
    expect(sync.getState().settings).toEqual(hidden('coolify'));
    await sync.update((current) => hidden('wanikani', current));
    expect(client.put).toHaveBeenLastCalledWith(expect.anything(), '"e9"');
  });

  it('on 409 shows the server settings, says the change did not apply, and drops queued changes', async () => {
    const other = hidden('coolify');
    const firstPut = deferred<SettingsReply>();
    const put = vi.fn<SettingsApi['putSettings']>().mockReturnValueOnce(firstPut.promise).mockImplementation(async (settings) => reply(settings, '"e3"'));
    const sync = createSettingsSync({ fetchSettings: async () => reply(defaultSettings()), putSettings: put });
    await sync.reload();

    const first = sync.update((current) => hidden('wanikani', current));
    const second = sync.update((current) => setCardVisible(current, 'server', false));
    firstPut.reject(new SettingsRequestError('Settings changed on another device.', 409, storage, reply(other, '"e7"')));

    await expect(first).resolves.toBe(false);
    await expect(second).resolves.toBe(false);
    expect(put).toHaveBeenCalledTimes(1);
    expect(sync.getState()).toMatchObject({ settings: other, saved: other, error: conflictMessage, saving: false });

    // The next change is based on the server's settings and sends its ETag.
    await expect(sync.update((current) => hidden('wanikani', current))).resolves.toBe(true);
    expect(put).toHaveBeenLastCalledWith(hidden('wanikani', other), '"e7"');
  });

  it('reports a failed change as saved when the next save stores it too', async () => {
    const firstPut = deferred<SettingsReply>();
    const put = vi.fn<SettingsApi['putSettings']>().mockReturnValueOnce(firstPut.promise).mockImplementation(async (settings) => reply(settings, '"e3"'));
    const sync = createSettingsSync(api({ putSettings: put }));
    await sync.reload();

    const first = sync.update((current) => hidden('wanikani', current));
    // The first request is on its way, so it can't include the second change.
    await vi.waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    const second = sync.update((current) => setCardVisible(current, 'server', false));
    firstPut.reject(new SettingsRequestError('Not saved.', 503));

    await expect(Promise.all([first, second])).resolves.toEqual([true, true]);
    expect(sync.getState().saved).toEqual(setCardVisible(hidden('wanikani', hidden('coolify')), 'server', false));
    expect(sync.getState()).toMatchObject({ error: null, saving: false });
  });

  it('reports both changes as failed when the next save fails too', async () => {
    const firstPut = deferred<SettingsReply>();
    const put = vi.fn<SettingsApi['putSettings']>().mockReturnValueOnce(firstPut.promise).mockRejectedValue(new SettingsRequestError('Still not saved.', 503));
    const sync = createSettingsSync(api({ putSettings: put }));
    await sync.reload();

    const first = sync.update((current) => hidden('wanikani', current));
    // The first request is on its way, so it can't include the second change.
    await vi.waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    const second = sync.update((current) => setCardVisible(current, 'server', false));
    firstPut.reject(new SettingsRequestError('Not saved.', 503));

    await expect(Promise.all([first, second])).resolves.toEqual([false, false]);
    expect(sync.getState()).toMatchObject({ settings: hidden('coolify'), saved: hidden('coolify'), error: 'Still not saved.', saving: false });
  });

  it('clears a load error once a load works again, but never a save error', async () => {
    const down = new SettingsRequestError('The server could not be reached.', 0);
    const fetchSettings = vi.fn<SettingsApi['fetchSettings']>().mockResolvedValue(reply(hidden('coolify')));
    const sync = createSettingsSync(api({ fetchSettings, putSettings: async () => Promise.reject(new SettingsRequestError('Not saved.', 503)) }));
    await sync.reload();

    fetchSettings.mockRejectedValueOnce(down);
    await sync.reload();
    expect(sync.getState()).toMatchObject({ status: 'ready', error: down.message });
    await sync.reload();
    expect(sync.getState().error).toBeNull();

    await sync.update((current) => hidden('wanikani', current));
    await sync.reload();
    expect(sync.getState().error).toBe('Not saved.');
    fetchSettings.mockRejectedValueOnce(down);
    await sync.reload();
    await sync.reload();
    expect(sync.getState().error).toBe('Not saved.');

    sync.dismissError();
    fetchSettings.mockRejectedValueOnce(down);
    await sync.reload();
    await sync.reload();
    expect(sync.getState().error).toBeNull();
  });

  it('rolls back a failed save and keeps the error', async () => {
    const sync = createSettingsSync(
      api({ putSettings: async () => Promise.reject(new SettingsRequestError('Settings are larger than 64 KiB.', 413)) })
    );
    await sync.reload();
    await expect(sync.update((current) => hidden('wanikani', current))).resolves.toBe(false);
    expect(sync.getState()).toMatchObject({ settings: hidden('coolify'), error: 'Settings are larger than 64 KiB.' });
  });
});
