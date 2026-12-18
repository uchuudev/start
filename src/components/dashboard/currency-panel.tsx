import { PanelMessage, PanelSkeleton } from '@/components/dashboard/panel-message';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { CardProps } from '@/cards/types';
import type { CurrencyRate } from '@/types/dashboard';

type CurrencyPanelProps = CardProps<'currency'>;

const getRateDate = (message: string | undefined): string | null => {
  if (!message?.startsWith('Rates for ')) {
    return null;
  }

  return message.replace('Rates for ', '');
};

const money = (currency: string, amount: number, maximumFractionDigits: number): string =>
  new Intl.NumberFormat('en-GB', { style: 'currency', currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits, minimumFractionDigits: maximumFractionDigits }).format(amount);

/**
 * The rate read the other way, in a round amount of the foreign currency: "¥1,000 = £5.07".
 * `null` when the currency code is not one `Intl` knows.
 */
const inverse = (rate: CurrencyRate, base: string): string | null => {
  if (!(rate.rate > 0)) {
    return null;
  }
  // 1 unit for currencies near or above the base (USD, EUR); the next power of ten for small ones (JPY: 1,000).
  const unit = rate.rate >= 10 ? 10 ** Math.ceil(Math.log10(rate.rate)) : 1;
  try {
    return `${money(rate.currency, unit, 0)} = ${money(base, unit / rate.rate, 2)}`;
  } catch {
    return null;
  }
};

export const CurrencyPanel = ({ data: currency }: CurrencyPanelProps): React.JSX.Element => {
  const rates = currency?.rates ?? [];
  const failed = currency?.status === 'error';

  return (
    <Card>
      <CardHeader>
        <CardTitle>Currency</CardTitle>
        <CardDescription>{getRateDate(currency?.message) ?? (failed ? 'unavailable' : currency ? '' : 'connecting…')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col p-0">
        {!currency ? (
          <div className="p-3">
            <PanelSkeleton rows={3} />
          </div>
        ) : (
          <>
            {rates.length ? (
              <p className="flex items-baseline justify-between gap-3 px-3 py-2">
                <span className="label">
                  Base <span className="font-semibold text-foreground">{currency.base.currency}</span>
                </span>
                <span className="readout text-sm text-muted-foreground">{currency.base.amount} =</span>
              </p>
            ) : null}

            {failed || !rates.length ? (
              <div className="p-3">
                <PanelMessage tone={failed ? 'error' : 'info'} message={currency.message ?? 'No rates returned.'} />
              </div>
            ) : null}

            <ul className="flex flex-1 flex-col">
              {rates.map((rate) => (
                <li key={rate.currency} className="flex flex-1 items-center justify-between gap-3 border-t px-3 py-2" data-rate={rate.currency}>
                  <span className="label font-semibold text-foreground">{rate.currency}</span>
                  <span className="min-w-0 text-right">
                    <span className="readout block text-xl font-medium leading-tight">{rate.amount}</span>
                    <span className="readout block truncate text-[11px] text-muted-foreground">{inverse(rate, currency.base.currency)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
};
