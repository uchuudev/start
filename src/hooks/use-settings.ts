import { useEffect, useState } from 'react';

import { clearLegacySettings, readLegacySettings } from '@/lib/legacy-settings';
import { fetchSettings, putSettings, type SettingsReply } from '@/lib/settings-api';
import type { SettingsDocument } from '@/settings';

import { createSettingsSync, initialSettingsSyncState, type SettingsSyncState } from './settings-sync';

export type SettingsController = SettingsSyncState & {
  /**
   * Applies a change now and saves it; on failure the change is undone and `error` is set. Resolves
   * to whether it was saved. Does nothing (resolves `false`) until `status` is `ready`.
   */
  update: (change: (current: SettingsDocument) => SettingsDocument) => Promise<boolean>;
  dismissError: () => void;
  reload: () => Promise<SettingsReply | null>;
};

/**
 * The shared settings from `GET/PUT /api/settings` (logic in `createSettingsSync`). The settings
 * are reloaded when the tab becomes visible so changes made on another device show up. On first
 * load, provisional #31 settings found in this browser are imported once if the server has none.
 */
export const useSettings = (): SettingsController => {
  const [state, setState] = useState<SettingsSyncState>(initialSettingsSyncState);
  const [sync] = useState(() => createSettingsSync({ fetchSettings, putSettings }, setState));

  useEffect(() => {
    let cancelled = false;
    const firstLoad = async (): Promise<void> => {
      const response = await sync.reload();
      const legacy = readLegacySettings();
      if (cancelled || !response || !legacy) {
        return;
      }
      if (response.storage.persisted) {
        // The server already has settings: they win over this browser's old ones.
        clearLegacySettings();
      } else if (response.storage.writable && (await sync.update(() => legacy))) {
        clearLegacySettings();
      }
    };
    void firstLoad();

    const onVisible = (): void => {
      if (document.visibilityState === 'visible') {
        void sync.reload();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [sync]);

  return { ...state, update: sync.update, dismissError: sync.dismissError, reload: sync.reload };
};
