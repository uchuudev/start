import { describe, expect, it } from 'vitest';

import { cardDefinitions } from '../../../server/cards';
import { cardIds } from '../../types/cards';
import { cardOptionFields } from '../option-fields';
import { defaultSettings, maxSettingsBytes } from '../schema';
import { validateSettings } from '../validate';

const errorOf = (raw: unknown): string => {
  const result = validateSettings(raw);
  if (result.ok) {
    throw new Error('expected a validation error');
  }
  return result.error;
};

const withCards = (cards: unknown[]): unknown => ({ version: 1, cards });

describe('validateSettings', () => {
  it('accepts the defaults and a full document with options', () => {
    expect(validateSettings(defaultSettings())).toEqual({ ok: true, settings: defaultSettings() });

    const settings = withCards([
      { id: 'coolify', visible: true, options: { hidden: ['old-app', 'a1b2c3'] } },
      { id: 'time', visible: true, options: { clocks: [{ label: 'NY', timeZone: 'America/New_York' }] } },
      { id: 'calendar', visible: false, options: { lookAheadDays: 14, limit: 3 } },
      { id: 'currency', visible: true, options: { base: 'EUR', symbols: ['USD', 'JPY'] } },
      { id: 'wanikani', visible: true, options: {} },
      { id: 'server', visible: true }
    ]);
    expect(validateSettings(settings)).toEqual({ ok: true, settings });
  });

  it('keeps entries for unknown cards with any JSON options', () => {
    const settings = withCards([{ id: 'future-card', visible: false, options: { anything: [1, { deep: true }] } }]);
    expect(validateSettings(settings)).toEqual({ ok: true, settings });
  });

  it('returns a copy', () => {
    const raw = { version: 1, cards: [{ id: 'coolify', visible: true, options: { hidden: ['a'] } }] };
    const result = validateSettings(raw);
    expect(result.ok && result.settings.cards[0]?.options).not.toBe(raw.cards[0]?.options);
  });

  it('rejects anything that is not a version 1 document', () => {
    expect(errorOf(null)).toMatch(/JSON object/);
    expect(errorOf([])).toMatch(/JSON object/);
    expect(errorOf({ cards: [] })).toMatch(/version/);
    expect(errorOf({ version: 2, cards: [] })).toMatch(/version 2/);
    expect(errorOf({ version: '1', cards: [] })).toMatch(/version/);
    expect(errorOf({ version: 1, cards: {} })).toMatch(/"cards" must be a list/);
  });

  it('rejects unknown fields, naming them', () => {
    expect(errorOf({ version: 1, cards: [], token: 'x' })).toBe('Unknown field "token". Settings have only "version" and "cards".');
    expect(errorOf(withCards([{ id: 'time', visible: true, title: 'x' }]))).toMatch(/cards\[0\] has an unknown field "title"/);
    expect(errorOf(withCards([{ id: 'calendar', visible: true, options: { url: 'https://example.com' } }]))).toMatch(
      /unknown option "url" for the calendar card/
    );
    expect(errorOf(withCards([{ id: 'server', visible: true, options: JSON.parse('{"__proto__": {"x": 1}}') }]))).toMatch(/unknown option "__proto__"/);
    expect(errorOf(withCards([{ id: 'server', visible: true, options: { constructor: 1 } }]))).toMatch(/unknown option "constructor"/);
  });

  it('rejects ill-typed entries', () => {
    expect(errorOf(withCards(['time']))).toMatch(/cards\[0\] must be an object/);
    expect(errorOf(withCards([{ id: 'Time!', visible: true }]))).toMatch(/cards\[0\]\.id/);
    expect(errorOf(withCards([{ id: 'time' }]))).toMatch(/visible must be true or false/);
    expect(errorOf(withCards([{ id: 'time', visible: 'yes' }]))).toMatch(/visible/);
    expect(errorOf(withCards([{ id: 'time', visible: true, options: [] }]))).toMatch(/options must be an object/);
    expect(errorOf(withCards([{ id: 'time', visible: true }, { id: 'time', visible: false }]))).toMatch(/listed twice/);
  });

  it('rejects invalid option values with the field path', () => {
    const cases: Array<[unknown, RegExp]> = [
      [{ id: 'calendar', visible: true, options: { limit: 0 } }, /cards\[0\]\.options\.limit must be a whole number from 1 to 50/],
      [{ id: 'calendar', visible: true, options: { lookAheadDays: 1.5 } }, /lookAheadDays/],
      [{ id: 'currency', visible: true, options: { base: 'gbp' } }, /three-letter currency code/],
      [{ id: 'currency', visible: true, options: { symbols: [] } }, /1 to 20 currency codes/],
      [{ id: 'currency', visible: true, options: { symbols: ['USD', 'USD'] } }, /must not repeat/],
      [{ id: 'coolify', visible: true, options: { hidden: [' padded '] } }, /non-empty text/],
      [{ id: 'coolify', visible: true, options: { hidden: 'web' } }, /list of at most 100/],
      [{ id: 'time', visible: true, options: { clocks: [] } }, /1 to 8 clocks/],
      [{ id: 'time', visible: true, options: { clocks: [{ label: 'X', timeZone: 'Mars/Olympus' }] } }, /clocks\[0\]\.timeZone must be an IANA/],
      [{ id: 'time', visible: true, options: { clocks: [{ label: 'X', timeZone: 'UTC', extra: 1 }] } }, /"label" and "timeZone"/]
    ];
    for (const [entry, message] of cases) {
      expect(errorOf(withCards([entry])), JSON.stringify(entry)).toMatch(message);
    }
  });

  it('rejects oversized documents', () => {
    expect(errorOf(withCards(Array.from({ length: 101 }, (_, index) => ({ id: `card-${index}`, visible: true }))))).toMatch(/at most 100/);
    expect(errorOf(withCards([{ id: 'big', visible: true, options: { blob: 'x'.repeat(maxSettingsBytes) } }]))).toMatch(/larger than 64 KiB/);
  });

  it('accepts every card default as stored options, and the server parses stored options unchanged', () => {
    // Keeps the strict checks here and each card's lenient `options.parse` in agreement.
    for (const id of cardIds) {
      const definition = cardDefinitions[id];
      const defaults = definition.options.defaults({}) as Record<string, unknown>;
      expect(Object.keys(defaults).sort(), id).toEqual(Object.keys(cardOptionFields[id]).sort());
      const settings = withCards([{ id, visible: true, options: defaults }]);
      expect(validateSettings(settings).ok, id).toBe(true);
      expect((definition.options.parse as (raw: unknown, defaults: unknown) => unknown)(defaults, defaults), id).toEqual(defaults);
    }
  });
});
