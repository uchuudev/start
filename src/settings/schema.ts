import { cardIds } from '../types/cards';

/**
 * The settings document, version 1. One JSON document holds every setting that is shared between
 * devices: card order, visibility and per-card options. It is stored on the server
 * (`DATA_DIR/settings.json`), served by `GET/PUT /api/settings`, and is also the export format.
 * It never contains secrets (those stay in env), so exports are safe to share. The theme is not
 * part of it: it stays per device in localStorage.
 *
 * Shared by the server and the browser, so this folder is pure TypeScript: no DOM, no Node APIs,
 * relative imports only.
 */
export const settingsVersion = 1;

/** One card's entry. The position in `cards` is the display order. */
export type CardSetting = {
  /** A card id. Ids this build does not know (a removed card, a newer export) are kept but ignored. */
  id: string;
  visible: boolean;
  /**
   * Options chosen in the settings; each field overrides the card's default for that field.
   * Missing fields (or a missing `options`) use the default. See `option-fields.ts`.
   */
  options?: Record<string, unknown>;
};

export type SettingsDocument = {
  version: typeof settingsVersion;
  cards: CardSetting[];
};

/** Upper bound for a document when it is saved or imported, as compact JSON, and for `PUT /api/settings` bodies. */
export const maxSettingsBytes = 64 * 1024;
/**
 * Upper bound for the stored file. It is indented and lists every card, so it can be much larger than what was saved:
 * up to about 18 times, for short lists nested as deeply as allowed.
 */
export const maxSettingsFileBytes = 32 * maxSettingsBytes;
/** Upper bound for `cards` entries, known and unknown together. */
export const maxCardEntries = 100;
/** How deeply the options of a card this build does not know may nest (objects and lists). */
export const maxUnknownOptionsDepth = 8;
/** What a card id may look like (also for ids this build does not know). */
export const cardIdPattern = /^[a-z0-9][a-z0-9_-]{0,63}$/;

/** Every card in the default order, visible, with default options. */
export const defaultSettings = (): SettingsDocument => ({
  version: settingsVersion,
  cards: cardIds.map((id) => ({ id, visible: true }))
});

/** Response of `GET /api/settings` and `PUT /api/settings`. */
export type SettingsResponse = {
  settings: SettingsDocument;
  storage: SettingsStorageStatus;
};

/** Where the settings live on the server, for the notices in the settings panel. */
export type SettingsStorageStatus = {
  /** False when `DATA_DIR` cannot be written: settings can be read but not saved. */
  writable: boolean;
  /** True when a settings file exists (false: defaults, nothing saved yet). */
  persisted: boolean;
  /** True when the settings file was unreadable; it was kept as `settings.json.<time>.bak` and defaults are used. */
  recovered: boolean;
};

/** Error response of `/api/settings`. */
export type SettingsErrorResponse = {
  error: string;
  /** Present on `503` (the server cannot save: `DATA_DIR` not writable) and `409`. */
  storage?: SettingsStorageStatus;
  /** Present on `409` (the settings changed since the `If-Match` ETag): the current document. */
  settings?: SettingsDocument;
};
