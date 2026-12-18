import { isCardId } from '../types/cards';
import { cardOptionFields, optionFieldError, type OptionField } from './option-fields';
import { cardIdPattern, maxCardEntries, maxSettingsBytes, settingsVersion, type CardSetting, type SettingsDocument } from './schema';

export type SettingsResult = { ok: true; settings: SettingsDocument } | { ok: false; error: string };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const unknownKey = (value: Record<string, unknown>, allowed: readonly string[]): string | undefined =>
  Object.keys(value).find((key) => !allowed.includes(key));

/** Size of the document as UTF-8 JSON, the way it is stored. */
export const settingsByteLength = (value: unknown): number => new TextEncoder().encode(JSON.stringify(value)).length;

const fail = (error: string): SettingsResult => ({ ok: false, error });

/**
 * Strict check of a version 1 document, as stored on the server and sent with `PUT /api/settings`.
 * Unknown or ill-typed fields are rejected with a message that names them, instead of being
 * dropped, so a bad save or import is never half applied. Entries for card ids this build does not
 * know are accepted (their options only need to be a JSON object) and kept. Older documents go
 * through `migrateSettings` first. Returns a deep copy.
 */
export const validateSettings = (raw: unknown): SettingsResult => {
  if (!isRecord(raw)) {
    return fail('Settings must be a JSON object.');
  }
  const extra = unknownKey(raw, ['version', 'cards']);
  if (extra !== undefined) {
    return fail(`Unknown field "${extra}". Settings have only "version" and "cards".`);
  }
  if (raw.version !== settingsVersion) {
    return fail(`Unsupported settings version ${JSON.stringify(raw.version) ?? 'undefined'}; expected ${settingsVersion}.`);
  }
  if (!Array.isArray(raw.cards)) {
    return fail('"cards" must be a list.');
  }
  if (raw.cards.length > maxCardEntries) {
    return fail(`"cards" can have at most ${maxCardEntries} entries.`);
  }
  if (settingsByteLength(raw) > maxSettingsBytes) {
    return fail(`Settings are larger than ${maxSettingsBytes / 1024} KiB.`);
  }

  const seen = new Set<string>();
  const cards: CardSetting[] = [];
  for (const [index, entry] of raw.cards.entries()) {
    const path = `cards[${index}]`;
    if (!isRecord(entry)) {
      return fail(`${path} must be an object.`);
    }
    const entryExtra = unknownKey(entry, ['id', 'visible', 'options']);
    if (entryExtra !== undefined) {
      return fail(`${path} has an unknown field "${entryExtra}".`);
    }
    if (typeof entry.id !== 'string' || !cardIdPattern.test(entry.id)) {
      return fail(`${path}.id must be a card id (lower-case letters, digits, "-" or "_").`);
    }
    if (seen.has(entry.id)) {
      return fail(`Card "${entry.id}" is listed twice.`);
    }
    seen.add(entry.id);
    if (typeof entry.visible !== 'boolean') {
      return fail(`${path}.visible must be true or false.`);
    }

    const card: CardSetting = { id: entry.id, visible: entry.visible };
    if (entry.options !== undefined) {
      if (!isRecord(entry.options)) {
        return fail(`${path}.options must be an object.`);
      }
      if (isCardId(entry.id)) {
        const fields = cardOptionFields[entry.id] as Record<string, OptionField>;
        for (const [name, value] of Object.entries(entry.options)) {
          const field = Object.hasOwn(fields, name) ? fields[name] : undefined;
          if (!field) {
            return fail(`${path}.options has an unknown option "${name}" for the ${entry.id} card.`);
          }
          const error = optionFieldError(field, value, `${path}.options.${name}`);
          if (error) {
            return fail(error);
          }
        }
      }
      card.options = JSON.parse(JSON.stringify(entry.options)) as Record<string, unknown>;
    }
    cards.push(card);
  }

  return { ok: true, settings: { version: settingsVersion, cards } };
};
