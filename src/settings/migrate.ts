import { cardIds } from '../types/cards';
import { normalizeSettings } from './document';
import { settingsVersion } from './schema';
import { validateSettings, type SettingsResult } from './validate';

/**
 * Migrations from older settings formats to the current version. Each step turns version `from`
 * into version `from + 1`; `migrateSettings` runs them in a row. To change the format: bump
 * `settingsVersion`, add a step here and a test in `src/settings/__tests__/migrate.test.ts`.
 */
type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;

/**
 * Version 0 is the provisional browser format from #31 (`localStorage['start:settings']`):
 * `{ "theme": "dark", "hiddenCards": ["wanikani"] }`, with no version field. Cards keep the
 * default order; hidden ids this build does not know are dropped. The theme stays per device and is
 * not part of the shared settings (`legacyTheme` reads it).
 */
const v0ToV1: Migration = (raw) => {
  const hidden = Array.isArray(raw.hiddenCards) ? raw.hiddenCards.filter((id): id is string => typeof id === 'string') : [];
  return {
    version: 1,
    cards: cardIds.map((id) => ({ id, visible: !hidden.includes(id) }))
  };
};

const migrations: Record<number, Migration> = {
  0: v0ToV1
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Whether a JSON value looks like the version 0 (provisional #31) format. */
export const isLegacySettings = (raw: unknown): boolean =>
  isRecord(raw) && !('version' in raw) && ('hiddenCards' in raw || 'theme' in raw);

/** The theme of a version 0 document, if it has a valid one. */
export const legacyTheme = (raw: unknown): 'system' | 'light' | 'dark' | undefined =>
  isRecord(raw) && isLegacySettings(raw) && (raw.theme === 'system' || raw.theme === 'light' || raw.theme === 'dark') ? raw.theme : undefined;

/** Brings a document of any known version up to the current one. Does not validate the result. */
export const migrateSettings = (raw: unknown): { ok: true; value: Record<string, unknown> } | { ok: false; error: string } => {
  if (!isRecord(raw)) {
    return { ok: false, error: 'Settings must be a JSON object.' };
  }

  let version: number;
  if (isLegacySettings(raw)) {
    version = 0;
  } else if (typeof raw.version === 'number' && Number.isInteger(raw.version) && raw.version >= 0) {
    version = raw.version;
  } else {
    return { ok: false, error: 'This is not a Start settings file (it has no valid "version").' };
  }

  if (version > settingsVersion) {
    return { ok: false, error: `These settings are version ${version}, made by a newer Start; this one reads up to version ${settingsVersion}.` };
  }

  let current = raw;
  while (version < settingsVersion) {
    const step = migrations[version];
    if (!step) {
      return { ok: false, error: `Settings version ${version} can no longer be read.` };
    }
    current = step(current);
    version += 1;
  }
  return { ok: true, value: current };
};

/**
 * Reads an imported or stored document of any version: migrates it, validates it strictly and
 * fills in cards that are missing. Unknown card ids are kept but have no effect.
 */
export const readSettings = (raw: unknown, maxBytes?: number): SettingsResult => {
  const migrated = migrateSettings(raw);
  if (!migrated.ok) {
    return migrated;
  }
  const validated = validateSettings(migrated.value, maxBytes);
  return validated.ok ? { ok: true, settings: normalizeSettings(validated.settings) } : validated;
};
