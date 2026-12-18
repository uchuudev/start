import { legacyTheme, readSettings, type SettingsDocument } from '@/settings';

import type { Theme } from './theme';

/**
 * Export and import of the settings as a JSON file. The file is the settings document itself
 * (`{ "version": 1, "cards": [...] }`); older versions are migrated on import (`src/settings/migrate.ts`).
 */

export const settingsFileName = (date = new Date()): string => `start-settings-${date.toISOString().slice(0, 10)}.json`;

export const settingsToJson = (settings: SettingsDocument): string => `${JSON.stringify(settings, null, 2)}\n`;

export type ImportResult =
  | { ok: true; settings: SettingsDocument; /** Theme of a version 0 file, applied to this device only. */ theme?: Theme }
  | { ok: false; error: string };

/** Reads an imported file's text: JSON, any known version, strictly validated. */
export const parseSettingsFile = (text: string): ImportResult => {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'That file is not JSON.' };
  }
  const result = readSettings(raw);
  if (!result.ok) {
    return { ok: false, error: `That file can't be imported: ${result.error}` };
  }
  const theme = legacyTheme(raw);
  return theme ? { ...result, theme } : result;
};

/** Starts a download of the settings as a JSON file. */
export const downloadSettings = (settings: SettingsDocument): void => {
  const blob = new Blob([settingsToJson(settings)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = settingsFileName();
  link.click();
  URL.revokeObjectURL(url);
};
