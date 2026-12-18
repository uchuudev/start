import { afterEach, describe, expect, it, vi } from 'vitest';

import { getCurrency, getCurrencyConfig, parseFrankfurter } from '../currency';
import { clearCache } from '../shared';

afterEach(() => clearCache());

describe('getCurrencyConfig', () => {
  it('defaults to GBP against USD, JPY and EUR', () => {
    vi.stubEnv('CURRENCY_BASE', '');
    vi.stubEnv('CURRENCY_SYMBOLS', '');
    expect(getCurrencyConfig()).toEqual({ base: 'GBP', symbols: ['USD', 'JPY', 'EUR'] });
  });

  it('reads overrides, drops invalid codes, duplicates and the base itself', () => {
    vi.stubEnv('CURRENCY_BASE', 'usd');
    vi.stubEnv('CURRENCY_SYMBOLS', 'eur, jpy,EUR,USD,nope,,GBP');
    expect(getCurrencyConfig()).toEqual({ base: 'USD', symbols: ['EUR', 'JPY', 'GBP'] });
  });
});

describe('parseFrankfurter', () => {
  it('maps rates in the configured order and formats amounts', () => {
    const section = parseFrankfurter(
      { base: 'GBP', date: '2026-12-18', rates: { EUR: 1.1955, JPY: 206.66, USD: 1.2796 } },
      'GBP',
      ['USD', 'JPY', 'EUR']
    );

    expect(section.status).toBe('ready');
    expect(section.message).toBe('Rates for 2026-12-18');
    expect(section.base).toEqual({ currency: 'GBP', symbol: '£', amount: '£1.00' });
    expect(section.rates).toEqual([
      { currency: 'USD', symbol: '$', amount: '$1.28', rate: 1.2796 },
      { currency: 'JPY', symbol: '¥', amount: '¥207', rate: 206.66 },
      { currency: 'EUR', symbol: '€', amount: '€1.20', rate: 1.1955 }
    ]);
  });

  it('drops missing or invalid rates', () => {
    const section = parseFrankfurter({ rates: { USD: 'x', JPY: 0 } }, 'GBP', ['USD', 'JPY', 'EUR']);
    expect(section.rates).toEqual([]);
    expect(section.message).toBeUndefined();
  });

  it('rejects a payload without rates', () => {
    expect(() => parseFrankfurter({ message: 'not found' } as never, 'GBP', ['USD'])).toThrow(/unexpected format/);
  });
});

describe('getCurrency', () => {
  it('returns an error section instead of throwing when the API fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('down', { status: 503 })));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const section = await getCurrency();
    expect(section.status).toBe('error');
    expect(section.message).toBe('Currency rates are unavailable.');
    expect(section.rates).toEqual([]);
  });
});
