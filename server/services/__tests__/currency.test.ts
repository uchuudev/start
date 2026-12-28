import { describe, expect, it, vi } from 'vitest';

import { loadCard } from '../../cards/__tests__/load-card';
import { currencyCard } from '../../cards/currency';
import { formatAmount, getCurrencyConfig, parseFrankfurter } from '../currency';

describe('getCurrencyConfig', () => {
  it('defaults to GBP against USD, JPY and EUR', () => {
    vi.stubEnv('CURRENCY_BASE', '');
    vi.stubEnv('CURRENCY_SYMBOLS', '');
    expect(getCurrencyConfig(process.env)).toEqual({ base: 'GBP', symbols: ['USD', 'JPY', 'EUR'] });
  });

  it('reads overrides, drops invalid codes, duplicates and the base itself', () => {
    vi.stubEnv('CURRENCY_BASE', 'usd');
    vi.stubEnv('CURRENCY_SYMBOLS', 'eur, jpy,EUR,USD,nope,,GBP');
    expect(getCurrencyConfig(process.env)).toEqual({ base: 'USD', symbols: ['EUR', 'JPY', 'GBP'] });
  });
});

describe('getCurrencyConfig limits', () => {
  it('compares with at most as many currencies as the settings form accepts', () => {
    const codes = Array.from({ length: 25 }, (_, index) => `AA${String.fromCharCode(65 + index)}`);
    expect(getCurrencyConfig({ CURRENCY_SYMBOLS: codes.join(',') }).symbols).toEqual(codes.slice(0, 20));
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

  it('shows small rates (JPY as the base) with three significant digits instead of zero', () => {
    const section = parseFrankfurter({ base: 'JPY', rates: { GBP: 0.00484, USD: 0.00649, KRW: 9.4 } }, 'JPY', ['GBP', 'USD', 'KRW']);
    expect(section.rates.map((rate) => rate.amount)).toEqual(['£0.00484', '$0.00649', '₩9.4']);
  });

  it('keeps two decimals from 0.1 up and none from 100 up', () => {
    expect([0.1, 0.8537, 1, 99.5, 206.66].map((amount) => formatAmount('EUR', amount))).toEqual(['€0.10', '€0.85', '€1.00', '€99.50', '€207']);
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

describe('currency card', () => {
  it('maps Frankfurter rates for the configured currencies', async () => {
    vi.stubEnv('CURRENCY_BASE', 'GBP');
    vi.stubEnv('CURRENCY_SYMBOLS', 'USD,JPY');
    const fetchMock = vi.fn(async (_url: string | URL) =>
      Response.json({ base: 'GBP', date: '2026-12-18', rates: { USD: 1.27, JPY: 196.5 } })
    );
    vi.stubGlobal('fetch', fetchMock);

    const section = await loadCard('currency');
    expect(section).toMatchObject({ status: 'ready', message: 'Rates for 2026-12-18', base: { currency: 'GBP' } });
    expect(section.rates.map((rate) => [rate.currency, rate.rate])).toEqual([
      ['USD', 1.27],
      ['JPY', 196.5]
    ]);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe('https://api.frankfurter.dev/v1/latest?base=GBP&symbols=USD%2CJPY');
  });

  it('parses base and symbol options, keeping env defaults for bad values', () => {
    const defaults = currencyCard.options.defaults({ CURRENCY_BASE: 'EUR', CURRENCY_SYMBOLS: 'USD' });
    expect(defaults).toEqual({ base: 'EUR', symbols: ['USD'] });
    expect(currencyCard.options.parse({ base: 'jpy', symbols: ['gbp', 'JPY', 'x'] }, defaults)).toEqual({ base: 'JPY', symbols: ['GBP'] });
    expect(currencyCard.options.parse({ base: 12, symbols: 'USD' }, defaults)).toEqual(defaults);
  });

  it('returns an error section instead of throwing when the API fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('down', { status: 503 })));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const section = await loadCard('currency');
    expect(section.status).toBe('error');
    expect(section.message).toBe('Currency rates are unavailable.');
    expect(section.rates).toEqual([]);
  });
});

describe('currency card with only its base to compare', () => {
  it('sends no request with an empty symbols list', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const payload = await loadCard('currency', { env: {}, options: { base: 'JPY', symbols: ['JPY'] } });
    expect(payload.status).toBe('ready');
    expect(payload.rates).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
