import { cardOptionFields } from '../../src/settings/option-fields';
import type { CurrencyRate, CurrencySection } from '../../src/types/dashboard';

import { ensureOk, getEnv, readyMeta, ServiceError, withTimeout, type CardEnv } from './shared';

type FrankfurterResponse = {
  base?: unknown;
  date?: unknown;
  rates?: unknown;
};

const currencyCode = /^[A-Z]{3}$/;

/** Valid, unique ISO 4217 codes from a comma-separated string or a list; `fallback` when none are valid. */
export const parseCurrencyCodes = (raw: string | readonly unknown[] | undefined, fallback: string[]): string[] => {
  const codes = (typeof raw === 'string' ? raw.split(',') : (raw ?? []))
    .filter((code): code is string => typeof code === 'string')
    .map((code) => code.trim().toUpperCase())
    .filter((code) => currencyCode.test(code));

  return codes.length ? [...new Set(codes)] : fallback;
};

export type CurrencyConfig = { base: string; symbols: string[] };

/** Base and target currencies from `CURRENCY_BASE` and `CURRENCY_SYMBOLS`, with defaults. */
export const getCurrencyConfig = (env: CardEnv): CurrencyConfig => {
  const base = parseCurrencyCodes(getEnv('CURRENCY_BASE', env), ['GBP'])[0] ?? 'GBP';
  const symbols = parseCurrencyCodes(getEnv('CURRENCY_SYMBOLS', env), ['USD', 'JPY', 'EUR'])
    .filter((code) => code !== base)
    .slice(0, cardOptionFields.currency.symbols.max);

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
      // Two decimals would turn a small rate (1 JPY in GBP) into zero.
      ...(amount < 0.1 ? { maximumSignificantDigits: 3 } : { maximumFractionDigits: amount >= 100 ? 0 : 2 })
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
};

export const baseCurrency = (base: string): CurrencySection['base'] => ({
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

/** Loads the latest rates from Frankfurter. Throws on failure. */
export const loadCurrency = async ({ base, symbols }: CurrencyConfig, signal?: AbortSignal): Promise<CurrencySection> => {
  // Nothing to compare with (for example only the base was listed): no request with an empty `symbols=`.
  if (!symbols.length) {
    return { ...readyMeta(), base: baseCurrency(base), rates: [], message: 'No currencies to compare with.' };
  }
  const url = new URL('https://api.frankfurter.dev/v1/latest');
  url.searchParams.set('base', base);
  url.searchParams.set('symbols', symbols.join(','));

  const data = await withTimeout(
    async (requestSignal) => {
      const response = await fetch(url, { signal: requestSignal });
      await ensureOk(response, 'Currency request');
      return (await response.json()) as FrankfurterResponse;
    },
    8_000,
    signal
  );

  return parseFrankfurter(data, base, symbols);
};
