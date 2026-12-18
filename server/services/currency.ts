import type { CurrencyRate, CurrencySection } from '../../src/types/dashboard';

import { cached, ensureOk, errorMeta, getEnv, readyMeta, ServiceError, withTimeout } from './shared';

type FrankfurterResponse = {
  base?: unknown;
  date?: unknown;
  rates?: unknown;
};

const currencyCode = /^[A-Z]{3}$/;

const parseCodes = (raw: string | undefined, fallback: string[]): string[] => {
  const codes = (raw ?? '')
    .split(',')
    .map((code) => code.trim().toUpperCase())
    .filter((code) => currencyCode.test(code));

  return codes.length ? [...new Set(codes)] : fallback;
};

export const getCurrencyConfig = (): { base: string; symbols: string[] } => {
  const base = parseCodes(getEnv('CURRENCY_BASE'), ['GBP'])[0] ?? 'GBP';
  const symbols = parseCodes(getEnv('CURRENCY_SYMBOLS'), ['USD', 'JPY', 'EUR']).filter((code) => code !== base);

  return { base, symbols };
};

const currencySymbol = (currency: string): string => {
  try {
    return (
      new Intl.NumberFormat('en-GB', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
        .formatToParts(0)
        .find((part) => part.type === 'currency')?.value ?? currency
    );
  } catch {
    return currency;
  }
};

export const formatAmount = (currency: string, amount: number): string => {
  try {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      maximumFractionDigits: amount >= 100 ? 0 : 2
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
};

export const baseCurrency = (base = getCurrencyConfig().base): CurrencySection['base'] => ({
  currency: base,
  symbol: currencySymbol(base),
  amount: formatAmount(base, 1)
});

/** Maps a Frankfurter `/latest` response onto the currency card. Missing rates are dropped. */
export const parseFrankfurter = (data: FrankfurterResponse, base: string, symbols: string[]): CurrencySection => {
  if (typeof data.rates !== 'object' || data.rates === null) {
    throw new ServiceError('Currency rates came back in an unexpected format.');
  }

  const rates = data.rates as Record<string, unknown>;

  return {
    ...readyMeta(),
    base: baseCurrency(base),
    rates: symbols.flatMap((currency): CurrencyRate[] => {
      const rate = rates[currency];
      if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) {
        return [];
      }

      return [{ currency, symbol: currencySymbol(currency), amount: formatAmount(currency, rate), rate }];
    }),
    message: typeof data.date === 'string' ? `Rates for ${data.date}` : undefined
  };
};

const loadCurrency = async (): Promise<CurrencySection> => {
  const { base, symbols } = getCurrencyConfig();
  const url = new URL('https://api.frankfurter.dev/v1/latest');
  url.searchParams.set('base', base);
  url.searchParams.set('symbols', symbols.join(','));

  const response = await withTimeout((signal) => fetch(url, { signal }));
  await ensureOk(response, 'Currency request');

  return parseFrankfurter((await response.json()) as FrankfurterResponse, base, symbols);
};

export const getCurrency = async (): Promise<CurrencySection> => {
  try {
    const { base, symbols } = getCurrencyConfig();
    return await cached(`currency:${base}:${symbols.join(',')}`, 60 * 60 * 1000, loadCurrency);
  } catch (error) {
    return {
      ...errorMeta(error, 'Currency rates are unavailable.'),
      base: baseCurrency(),
      rates: []
    };
  }
};
