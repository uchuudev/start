import { readSettings, type SettingsDocument } from '@/settings';

import { legacyStorageKey } from './theme';

/**
 * The provisional settings from #31 lived in this browser's localStorage. On first load, if the
 * server has no settings yet, they are imported once (`use-settings.ts`); then the key is removed.
 * The theme part was already moved to its own key by `loadTheme`.
 */

/** The legacy settings migrated to the current version, or `undefined` when there are none. */
export const readLegacySettings = (): SettingsDocument | undefined => {
  try {
    const raw = window.localStorage.getItem(legacyStorageKey);
    if (!raw) {
      return undefined;
    }
    const result = readSettings(JSON.parse(raw));
    return result.ok ? result.settings : undefined;
  } catch {
    return undefined;
  }
};

export const clearLegacySettings = (): void => {
  try {
    window.localStorage.removeItem(legacyStorageKey);
  } catch {
    // Blocked storage: nothing to clear.
  }
};
