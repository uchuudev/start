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

export type Clock = {
  label: string;
  timeZone: string;
};

export type Settings = {
  version: 1;
  theme: Theme;
  /** Cards the user switched off. */
  hiddenCards: CardId[];
  /** Hide cards whose server-side env config is missing. */
  hideUnconfigured: boolean;
  /** Clocks on the time card. Edit them through export/import. */
  clocks: Clock[];
};

export const defaultSettings: Settings = {
  version: 1,
  theme: 'system',
  hiddenCards: [],
  hideUnconfigured: true,
  clocks: [
    { label: 'UK', timeZone: 'Europe/London' },
    { label: 'Japan', timeZone: 'Asia/Tokyo' }
  ]
};

export const storageKey = 'start:settings';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const isTimeZone = (value: string): boolean => {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

const parseClocks = (value: unknown): Clock[] | undefined => {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const clocks = value
    .filter(isRecord)
    .map((clock) => ({
      label: typeof clock.label === 'string' ? clock.label.trim().slice(0, 24) : '',
      timeZone: typeof clock.timeZone === 'string' ? clock.timeZone.trim() : ''
    }))
    .filter((clock) => clock.label && clock.timeZone && isTimeZone(clock.timeZone))
    .slice(0, 6);

  return clocks.length ? clocks : undefined;
};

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
  const hideUnconfigured = typeof value.hideUnconfigured === 'boolean' ? value.hideUnconfigured : defaultSettings.hideUnconfigured;

  return {
    version: 1,
    theme,
    hiddenCards,
    hideUnconfigured,
    clocks: parseClocks(value.clocks) ?? defaultSettings.clocks
  };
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
