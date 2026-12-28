import { SettingsRequestError, type SettingsReply } from '@/lib/settings-api';
import { defaultSettings, settingsEqual, type SettingsDocument, type SettingsStorageStatus } from '@/settings';

export type SettingsSyncState = {
  /** The settings as shown: the server's, plus any change that is still being saved (optimistic). */
  settings: SettingsDocument;
  /** The settings as the server last confirmed them (what `/api/dashboard` uses). */
  saved: SettingsDocument;
  /**
   * `loading` until the first `GET /api/settings` answers; `error` when it failed (defaults are
   * shown and nothing can be saved until a reload works); `ready` after a successful load.
   */
  status: 'loading' | 'ready' | 'error';
  /** `null` until the server has answered. */
  storage: SettingsStorageStatus | null;
  saving: boolean;
  /** The last load or save error, safe to show. */
  error: string | null;
};

export type SettingsApi = {
  fetchSettings: () => Promise<SettingsReply>;
  putSettings: (settings: SettingsDocument, etag?: string) => Promise<SettingsReply>;
};

export type SettingsSync = {
  getState: () => SettingsSyncState;
  /**
   * Applies a change now and saves it; on failure the change is undone and `error` is set.
   * Resolves to whether it was saved, by itself or together with a later change. Refuses (resolves `false`, nothing sent) until the first
   * load has worked, so a failed load can never overwrite the server's settings with defaults.
   */
  update: (change: (current: SettingsDocument) => SettingsDocument) => Promise<boolean>;
  /** `GET /api/settings`; resolves `null` on failure. */
  reload: () => Promise<SettingsReply | null>;
  dismissError: () => void;
};

export const conflictMessage = 'Settings changed on another device; reloaded. Your change did not apply.';

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : 'Settings request failed.');

export const initialSettingsSyncState = (): SettingsSyncState => ({
  settings: defaultSettings(),
  saved: defaultSettings(),
  status: 'loading',
  storage: null,
  saving: false,
  error: null
});

/**
 * The settings client without React (`useSettings` wraps it). Changes are optimistic and saved one
 * at a time, each with the whole document and the `If-Match` ETag of the last confirmed settings;
 * a `409` (another device saved first) shows the server's settings and drops the change.
 * A reload whose GET started before a save started or finished is ignored, so a slow GET can
 * never undo a change that was just saved.
 */
export const createSettingsSync = (api: SettingsApi, onChange: (state: SettingsSyncState) => void = () => undefined): SettingsSync => {
  let state = initialSettingsSyncState();
  const set = (patch: Partial<SettingsSyncState>): void => {
    state = { ...state, ...patch };
    onChange(state);
  };

  /** What the server last confirmed, and its ETag. */
  let confirmed = state.saved;
  let etag: string | undefined;
  /** The newest document, saved or not. */
  let latest = state.settings;
  let queue: Promise<unknown> = Promise.resolve();
  let pending = 0;
  /** Bumped when a save starts and when it finishes; a GET that saw another value is stale. */
  let generation = 0;
  /** Whether `error` came from a load; a later load that works clears only that. */
  let isLoadError = false;
  /** Bumped on a `409`; saves queued before it are dropped (they were based on old settings). */
  let conflicts = 0;

  const setError = (error: string | null, fromLoad = false): void => {
    isLoadError = fromLoad;
    set({ error });
  };
  const show = (next: SettingsDocument): void => {
    latest = next;
    set({ settings: next });
  };
  const confirm = (reply: SettingsReply): void => {
    confirmed = reply.settings;
    etag = reply.etag;
    set({ saved: reply.settings, storage: reply.storage });
  };

  /** Each save's result by document, so a change merged into a newer save reports that save's result. */
  const results = new WeakMap<SettingsDocument, Promise<boolean>>();

  const save = (next: SettingsDocument): Promise<boolean> => {
    show(next);
    pending += 1;
    generation += 1;
    set({ saving: true });
    const conflictsAtStart = conflicts;

    const run = queue.then(async (): Promise<boolean | SettingsDocument> => {
      try {
        if (conflicts !== conflictsAtStart) {
          return false;
        }
        // A newer change was made while this one waited; that save sends this change too.
        if (latest !== next) {
          return latest;
        }
        const reply = await api.putSettings(next, etag);
        confirm(reply);
        setError(null);
        if (latest === next) {
          show(reply.settings);
        }
        return true;
      } catch (saveError) {
        if (saveError instanceof SettingsRequestError && saveError.status === 409 && saveError.current) {
          conflicts += 1;
          confirm(saveError.current);
          show(saveError.current.settings);
          setError(conflictMessage);
          return false;
        }
        if (saveError instanceof SettingsRequestError && saveError.storage) {
          set({ storage: saveError.storage });
        }
        // A newer change was made meanwhile; its save sends this change again, so its result counts for both.
        if (latest !== next) {
          return latest;
        }
        setError(messageOf(saveError));
        show(confirmed);
        return false;
      } finally {
        pending -= 1;
        generation += 1;
        set({ saving: pending > 0 });
      }
    });
    queue = run;
    // Resolved outside the queue, so waiting for a later save cannot deadlock it.
    const result = run.then((outcome) => (typeof outcome === 'boolean' ? outcome : (results.get(outcome) ?? true)));
    results.set(next, result);
    return result;
  };

  return {
    getState: () => state,
    update: (change) => {
      if (state.status !== 'ready') {
        return Promise.resolve(false);
      }
      const next = change(latest);
      if (settingsEqual(next, latest)) {
        // Nothing new, but `latest` may still be on its way: then the answer is that save's result.
        return results.get(latest) ?? Promise.resolve(true);
      }
      return save(next);
    },
    reload: async () => {
      const startedAt = generation;
      try {
        const reply = await api.fetchSettings();
        // Ignore an answer that may be older than a save made while it was in flight.
        if (generation === startedAt && pending === 0) {
          confirm(reply);
          show(reply.settings);
        }
        if (isLoadError) {
          setError(null);
        }
        if (state.status !== 'ready') {
          set({ status: 'ready' });
        }
        return reply;
      } catch (loadError) {
        // Not over a save error, which would then be gone after the next load.
        if (state.error === null || isLoadError) {
          setError(messageOf(loadError), true);
        }
        if (state.status === 'loading') {
          set({ status: 'error' });
        }
        return null;
      }
    },
    dismissError: () => setError(null)
  };
};
