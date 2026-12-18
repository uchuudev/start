import { legacyTheme } from '@/settings';

/**
 * The theme is the one setting that stays per device (in localStorage); everything else is shared
 * through the server (`src/settings`, `GET/PUT /api/settings`).
 */
export const themes = ['system', 'light', 'dark'] as const;
export type Theme = (typeof themes)[number];

export const themeStorageKey = 'start:theme';
/** The provisional #31 settings (`{ theme, hiddenCards }`), read once and then removed (`legacy-settings.ts`). */
export const legacyStorageKey = 'start:settings';

export const isTheme = (value: unknown): value is Theme => themes.some((theme) => theme === value);

const readStorage = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

export const saveTheme = (theme: Theme): void => {
  try {
    window.localStorage.setItem(themeStorageKey, theme);
  } catch {
    // Private mode or blocked storage: the theme just will not persist.
  }
};

/** The saved theme; falls back to the theme of the provisional #31 settings, then `system`. */
export const loadTheme = (): Theme => {
  const stored = readStorage(themeStorageKey);
  if (isTheme(stored)) {
    return stored;
  }
  try {
    const legacy = legacyTheme(JSON.parse(readStorage(legacyStorageKey) ?? 'null'));
    if (legacy) {
      saveTheme(legacy);
      return legacy;
    }
  } catch {
    // Unreadable legacy settings: ignore.
  }
  return 'system';
};

export const resolveTheme = (theme: Theme, prefersDark: boolean): 'light' | 'dark' =>
  theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme;
