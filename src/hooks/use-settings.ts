import { useCallback, useEffect, useRef, useState } from 'react';

import { clearLegacySettings, readLegacySettings } from '@/lib/legacy-settings';
import { fetchSettings, putSettings, SettingsRequestError } from '@/lib/settings-api';
import { defaultSettings, settingsEqual, type SettingsDocument, type SettingsResponse, type SettingsStorageStatus } from '@/settings';

export type SettingsController = {
  /** The settings as shown: the server's, plus any change that is still being saved (optimistic). */
  settings: SettingsDocument;
  /** The settings as the server last confirmed them (what `/api/dashboard` uses). */
  saved: SettingsDocument;
  /** `loading` until the first `GET /api/settings` answers; `error` when it failed (defaults are shown). */
  status: 'loading' | 'ready' | 'error';
  /** `null` until the server has answered. */
  storage: SettingsStorageStatus | null;
  saving: boolean;
  /** The last load or save error, safe to show. */
  error: string | null;
  /** Applies a change now and saves it; on failure the change is undone and `error` is set. Resolves to whether it was saved. */
  update: (change: (current: SettingsDocument) => SettingsDocument) => Promise<boolean>;
  dismissError: () => void;
  reload: () => Promise<SettingsResponse | null>;
};

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : 'Settings request failed.');

/**
 * The shared settings from `GET/PUT /api/settings`. Changes are optimistic and saved one at a time
 * (each save sends the whole document); the settings are reloaded when the tab becomes visible so
 * changes made on another device show up. On first load, provisional #31 settings found in this
 * browser are imported once if the server has none.
 */
export const useSettings = (): SettingsController => {
  const [settings, setSettings] = useState<SettingsDocument>(defaultSettings);
  const [status, setStatus] = useState<SettingsController['status']>('loading');
  const [storage, setStorage] = useState<SettingsStorageStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingSaves, setPendingSaves] = useState(0);
  const [saved, setSaved] = useState<SettingsDocument>(defaultSettings);

  /** What the server last confirmed (mirrored in `saved` for rendering). */
  const confirmed = useRef<SettingsDocument>(defaultSettings());
  const confirm = (next: SettingsDocument): void => {
    confirmed.current = next;
    setSaved(next);
  };
  /** The newest document, saved or not. */
  const latest = useRef<SettingsDocument>(confirmed.current);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const saving = useRef(0);

  const show = (next: SettingsDocument): void => {
    latest.current = next;
    setSettings(next);
  };

  const save = useCallback((next: SettingsDocument): Promise<boolean> => {
    show(next);
    saving.current += 1;
    setPendingSaves(saving.current);

    const run = queue.current.then(async (): Promise<boolean> => {
      // A newer change was made while this one waited; that save sends this change too.
      if (latest.current !== next) {
        return true;
      }
      try {
        const response = await putSettings(next);
        confirm(response.settings);
        setStorage(response.storage);
        setError(null);
        if (latest.current === next) {
          show(response.settings);
        }
        return true;
      } catch (saveError) {
        if (saveError instanceof SettingsRequestError && saveError.storage) {
          setStorage(saveError.storage);
        }
        setError(messageOf(saveError));
        if (latest.current === next) {
          show(confirmed.current);
        }
        return false;
      } finally {
        saving.current -= 1;
        setPendingSaves(saving.current);
      }
    });
    queue.current = run;
    return run;
  }, []);

  const update = useCallback(
    (change: (current: SettingsDocument) => SettingsDocument): Promise<boolean> => {
      const next = change(latest.current);
      return settingsEqual(next, latest.current) ? Promise.resolve(true) : save(next);
    },
    [save]
  );

  const reload = useCallback(async (): Promise<SettingsResponse | null> => {
    try {
      const response = await fetchSettings();
      // Do not overwrite a change that is being saved.
      if (saving.current === 0) {
        confirm(response.settings);
        show(response.settings);
      }
      setStorage(response.storage);
      setStatus('ready');
      return response;
    } catch (loadError) {
      setError(messageOf(loadError));
      setStatus((current) => (current === 'loading' ? 'error' : current));
      return null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const firstLoad = async (): Promise<void> => {
      const response = await reload();
      const legacy = readLegacySettings();
      if (cancelled || !response || !legacy) {
        return;
      }
      if (response.storage.persisted) {
        // The server already has settings: they win over this browser's old ones.
        clearLegacySettings();
      } else if (response.storage.writable && (await save(legacy))) {
        clearLegacySettings();
      }
    };
    void firstLoad();

    const onVisible = (): void => {
      if (document.visibilityState === 'visible') {
        void reload();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [reload, save]);

  return {
    settings,
    saved,
    status,
    storage,
    saving: pendingSaves > 0,
    error,
    update,
    dismissError: useCallback(() => setError(null), []),
    reload
  };
};
