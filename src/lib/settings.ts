export const cardIds = ['time', 'calendar', 'currency', 'wanikani', 'server', 'coolify'] as const;
export type CardId = (typeof cardIds)[number];

export const cardLabels: Record<CardId, string> = {
  time: 'Time',
  calendar: 'Calendar',
  currency: 'Currency',
  wanikani: 'WaniKani',
  server: 'Server',
  coolify: 'Coolify'
};

export const themes = ['system', 'light', 'dark'] as const;
export type Theme = (typeof themes)[number];

// Provisional: the card model and settings storage are reworked in #29.
export type Settings = {
  theme: Theme;
  /** Cards the user switched off. */
  hiddenCards: CardId[];
};

export const defaultSettings: Settings = {
  theme: 'system',
  hiddenCards: []
};

export const storageKey = 'start:settings';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Turns anything (stored or imported JSON) into valid settings. Unknown keys are dropped and
 * invalid values fall back to the defaults, so a bad import can never break the page.
 */
export const parseSettings = (value: unknown): Settings => {
  if (!isRecord(value)) {
    return defaultSettings;
  }

  const theme = themes.find((item) => item === value.theme) ?? defaultSettings.theme;
  const hiddenCards = Array.isArray(value.hiddenCards)
    ? cardIds.filter((id) => (value.hiddenCards as unknown[]).includes(id))
    : defaultSettings.hiddenCards;

  return { theme, hiddenCards };
};

export const loadSettings = (): Settings => {
  try {
    const raw = window.localStorage.getItem(storageKey);
    return raw ? parseSettings(JSON.parse(raw)) : defaultSettings;
  } catch {
    return defaultSettings;
  }
};

export const saveSettings = (settings: Settings): void => {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(settings));
  } catch {
    // Private mode or blocked storage: settings just will not persist.
  }
};

export const resolveTheme = (theme: Theme, prefersDark: boolean): 'light' | 'dark' =>
  theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme;

export const settingsFileName = (date = new Date()): string => `start-settings-${date.toISOString().slice(0, 10)}.json`;
