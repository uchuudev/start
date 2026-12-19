import { baseCurrency, getCurrencyConfig, loadCurrency, parseCurrencyCodes } from '../services/currency';
import { optionFields } from './options';
import type { ServerCardDefinition } from './types';

/** Exchange rates from Frankfurter; needs no key, so it is always configured. */
export const currencyCard: ServerCardDefinition<'currency'> = {
  id: 'currency',
  source: 'server',
  title: 'Currency',
  description: 'Exchange rates from Frankfurter',
  isConfigured: () => true,
  options: {
    defaults: getCurrencyConfig,
    parse: (raw, defaults) => {
      const fields = optionFields(raw);
      const base = typeof fields.base === 'string' ? (parseCurrencyCodes(fields.base, [defaults.base])[0] ?? defaults.base) : defaults.base;
      const symbols = Array.isArray(fields.symbols) ? parseCurrencyCodes(fields.symbols, defaults.symbols).slice(0, 20) : defaults.symbols;
      return { base, symbols: symbols.filter((code) => code !== base) };
    }
  },
  fetch: ({ options, signal }) => loadCurrency(options, signal),
  fallback: (meta, { options }) => ({ ...meta, base: baseCurrency(options.base), rates: [] }),
  errorMessage: 'Currency rates are unavailable.',
  timeoutMs: 8_000,
  // Frankfurter publishes once per working day.
  cache: { ttlMs: 60 * 60_000, staleMs: 6 * 60 * 60_000 }
};
