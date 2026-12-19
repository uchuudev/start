import type { CardId, CardOptions, Clock } from '../types/cards';

/**
 * How each card option is edited and validated. The settings UI renders one input per field from
 * these descriptions, and `validateSettings` checks stored values against them, so both agree.
 * `cardOptionFields` is typed from `CardOptions`, so a new option without a description here is a
 * compile error.
 */

type FieldBase = {
  label: string;
  /** One short line under the input. */
  help?: string;
};

/** A whole number within `[min, max]`. */
export type IntegerField = FieldBase & { kind: 'integer'; min: number; max: number };
/** One ISO 4217 currency code, e.g. "GBP". */
export type CurrencyField = FieldBase & { kind: 'currency' };
/** A list of ISO 4217 currency codes. */
export type CurrencyListField = FieldBase & { kind: 'currencyList'; min: number; max: number };
/** A list of free-text values, one per line. */
export type TextListField = FieldBase & { kind: 'textList'; max: number; maxLength: number };
/** A list of clocks (label + IANA time zone). */
export type ClockListField = FieldBase & { kind: 'clockList'; min: number; max: number; maxLabelLength: number };

export type OptionField = IntegerField | CurrencyField | CurrencyListField | TextListField | ClockListField;

/** The field kinds that can hold a value of type `T`. */
type FieldFor<T> = T extends number
  ? IntegerField
  : T extends string
    ? CurrencyField
    : T extends Clock[]
      ? ClockListField
      : T extends string[]
        ? CurrencyListField | TextListField
        : never;

export type CardOptionFields<K extends CardId> = { [F in keyof CardOptions[K]]-?: FieldFor<CardOptions[K][F]> };

export const cardOptionFields: { [K in CardId]: CardOptionFields<K> } = {
  time: {
    clocks: { kind: 'clockList', label: 'Clocks', help: 'A label and an IANA time zone, e.g. Europe/London.', min: 1, max: 8, maxLabelLength: 40 }
  },
  calendar: {
    lookAheadDays: { kind: 'integer', label: 'Look-ahead (days)', min: 1, max: 366 },
    limit: { kind: 'integer', label: 'Events to show', min: 1, max: 50 }
  },
  currency: {
    base: { kind: 'currency', label: 'Base currency', help: 'ISO code, e.g. GBP.' },
    symbols: { kind: 'currencyList', label: 'Compare with', help: 'ISO codes, comma separated.', min: 1, max: 20 }
  },
  wanikani: {},
  server: {},
  coolify: {
    hidden: {
      kind: 'textList',
      label: 'Hidden apps',
      help: 'Application or service names or uuids, one per line.',
      max: 100,
      maxLength: 200
    }
  }
};

/** The option fields of a card, as a list of `[name, field]`. */
export const optionFieldEntries = (id: CardId): Array<[string, OptionField]> =>
  Object.entries(cardOptionFields[id] as Record<string, OptionField>);

const currencyCode = /^[A-Z]{3}$/;

export const isValidTimeZone = (value: string): boolean => {
  if (!value || value.length > 64) {
    return false;
  }
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const hasDuplicates = (values: readonly string[]): boolean => new Set(values.map((value) => value.toLowerCase())).size !== values.length;

/**
 * Checks one option value against its field. Returns an error message that starts with `name`
 * (for example "limit must be a whole number from 1 to 50."), or `null` when the value is valid.
 * Values must already be normalized: codes upper case, text trimmed, no duplicates.
 */
export const optionFieldError = (field: OptionField, value: unknown, name: string): string | null => {
  switch (field.kind) {
    case 'integer':
      return typeof value === 'number' && Number.isInteger(value) && value >= field.min && value <= field.max
        ? null
        : `${name} must be a whole number from ${field.min} to ${field.max}.`;
    case 'currency':
      return typeof value === 'string' && currencyCode.test(value) ? null : `${name} must be a three-letter currency code such as "GBP".`;
    case 'currencyList':
      if (!Array.isArray(value) || value.length < field.min || value.length > field.max) {
        return `${name} must be a list of ${field.min} to ${field.max} currency codes.`;
      }
      if (!value.every((code) => typeof code === 'string' && currencyCode.test(code))) {
        return `${name} must only contain three-letter currency codes such as "USD".`;
      }
      return hasDuplicates(value as string[]) ? `${name} must not repeat a currency.` : null;
    case 'textList':
      if (!Array.isArray(value) || value.length > field.max) {
        return `${name} must be a list of at most ${field.max} entries.`;
      }
      if (!value.every((item) => typeof item === 'string' && item.length > 0 && item.length <= field.maxLength && item === item.trim())) {
        return `${name} entries must be non-empty text of at most ${field.maxLength} characters.`;
      }
      return hasDuplicates(value as string[]) ? `${name} must not repeat an entry.` : null;
    case 'clockList':
      if (!Array.isArray(value) || value.length < field.min || value.length > field.max) {
        return `${name} must be a list of ${field.min} to ${field.max} clocks.`;
      }
      for (const [index, clock] of value.entries()) {
        if (!isRecord(clock) || Object.keys(clock).some((key) => key !== 'label' && key !== 'timeZone')) {
          return `${name}[${index}] must be an object with "label" and "timeZone".`;
        }
        if (typeof clock.label !== 'string' || !clock.label.trim() || clock.label.length > field.maxLabelLength || clock.label !== clock.label.trim()) {
          return `${name}[${index}].label must be non-empty text of at most ${field.maxLabelLength} characters.`;
        }
        if (typeof clock.timeZone !== 'string' || !isValidTimeZone(clock.timeZone)) {
          return `${name}[${index}].timeZone must be an IANA time zone such as "Europe/London".`;
        }
      }
      return null;
  }
};

/** A rule between two options of one card; `message` gets the name to start with (a path or a label). */
export type CrossOptionError = { name: string; message: (name: string) => string };

/**
 * Checks rules that involve more than one option of a card, on the options given (stored fields,
 * or stored fields over the defaults in the form). Returns `null` when they agree.
 * Currency: the base must not be one of the compared currencies.
 */
export const crossOptionError = (id: CardId, options: Record<string, unknown>): CrossOptionError | null => {
  if (id === 'currency') {
    const { base, symbols } = options;
    if (typeof base === 'string' && Array.isArray(symbols) && symbols.includes(base)) {
      return { name: 'symbols', message: (name) => `${name} must not include the base currency ${base}.` };
    }
  }
  return null;
};

/** What an input holds while it is edited: text for most fields, rows for the clock list. */
export type OptionDraft = string | Clock[];

/** Turns a stored value into the text (or rows) an input shows. */
export const toOptionDraft = (field: OptionField, value: unknown): OptionDraft => {
  switch (field.kind) {
    case 'integer':
      return typeof value === 'number' ? String(value) : '';
    case 'currency':
      return typeof value === 'string' ? value : '';
    case 'currencyList':
      return Array.isArray(value) ? value.join(', ') : '';
    case 'textList':
      return Array.isArray(value) ? value.join('\n') : '';
    case 'clockList':
      return Array.isArray(value) ? (value as Clock[]).map((clock) => ({ label: clock.label, timeZone: clock.timeZone })) : [];
  }
};

export type DraftResult = { ok: true; value: unknown } | { ok: false; error: string };

/** Turns what the user typed into a value, normalized (trimmed, upper-cased codes) and validated. */
export const fromOptionDraft = (field: OptionField, draft: OptionDraft): DraftResult => {
  let value: unknown;
  if (Array.isArray(draft)) {
    value = draft.map((clock) => ({ label: clock.label.trim(), timeZone: clock.timeZone.trim() }));
  } else {
    const text = draft.trim();
    switch (field.kind) {
      case 'integer':
        value = /^-?\d+$/.test(text) ? Number(text) : Number.NaN;
        break;
      case 'currency':
        value = text.toUpperCase();
        break;
      case 'currencyList':
        value = text
          .split(/[\s,]+/)
          .map((code) => code.toUpperCase())
          .filter(Boolean);
        break;
      case 'textList':
        value = text
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean);
        break;
      case 'clockList':
        value = [];
        break;
    }
  }

  const error = optionFieldError(field, value, field.label);
  return error ? { ok: false, error } : { ok: true, value };
};
