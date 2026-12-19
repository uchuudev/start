import { describe, expect, it } from 'vitest';

import { cardOptionFields, crossOptionError, fromOptionDraft, isValidTimeZone, toOptionDraft } from '../option-fields';

const { calendar, currency, coolify, time } = cardOptionFields;

describe('option drafts', () => {
  it('round-trips values through the text an input shows', () => {
    const cases: Array<[Parameters<typeof toOptionDraft>[0], unknown]> = [
      [calendar.limit, 6],
      [currency.base, 'GBP'],
      [currency.symbols, ['USD', 'JPY']],
      [coolify.hidden, ['old-app', 'a1b2']],
      [time.clocks, [{ label: 'UK', timeZone: 'Europe/London' }]]
    ];
    for (const [field, value] of cases) {
      expect(fromOptionDraft(field, toOptionDraft(field, value))).toEqual({ ok: true, value });
    }
  });

  it('normalises what the user typed', () => {
    expect(fromOptionDraft(currency.base, ' eur ')).toEqual({ ok: true, value: 'EUR' });
    expect(fromOptionDraft(currency.symbols, 'usd, jpy  chf')).toEqual({ ok: true, value: ['USD', 'JPY', 'CHF'] });
    expect(fromOptionDraft(coolify.hidden, ' one \n\n two ')).toEqual({ ok: true, value: ['one', 'two'] });
    expect(fromOptionDraft(coolify.hidden, '')).toEqual({ ok: true, value: [] });
    expect(fromOptionDraft(time.clocks, [{ label: ' NY ', timeZone: ' America/New_York ' }])).toEqual({
      ok: true,
      value: [{ label: 'NY', timeZone: 'America/New_York' }]
    });
  });

  it('explains invalid input with the field label', () => {
    expect(fromOptionDraft(calendar.limit, 'six')).toEqual({ ok: false, error: 'Events to show must be a whole number from 1 to 50.' });
    expect(fromOptionDraft(calendar.lookAheadDays, '400')).toMatchObject({ ok: false });
    expect(fromOptionDraft(currency.base, 'EURO')).toMatchObject({ ok: false });
    expect(fromOptionDraft(currency.symbols, '')).toMatchObject({ ok: false, error: expect.stringMatching(/1 to 20/) });
    expect(fromOptionDraft(time.clocks, [{ label: 'X', timeZone: 'Nowhere/City' }])).toMatchObject({ ok: false, error: expect.stringMatching(/IANA/) });
  });

  it('checks time zones', () => {
    expect(isValidTimeZone('Asia/Tokyo')).toBe(true);
    expect(isValidTimeZone('UTC')).toBe(true);
    expect(isValidTimeZone('')).toBe(false);
    expect(isValidTimeZone('Not/AZone')).toBe(false);
  });
});

describe('crossOptionError', () => {
  it('flags a currency base that is also compared with', () => {
    const error = crossOptionError('currency', { base: 'JPY', symbols: ['USD', 'JPY'] });
    expect(error?.name).toBe('symbols');
    expect(error?.message('Compare with')).toBe('Compare with must not include the base currency JPY.');
    expect(crossOptionError('currency', { base: 'GBP', symbols: ['USD', 'JPY'] })).toBeNull();
    expect(crossOptionError('calendar', { limit: 3 })).toBeNull();
  });
});
