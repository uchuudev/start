import { PanelMessage } from '@/components/dashboard/panel-message';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { CardProps } from '@/cards/types';

type CurrencyPanelProps = CardProps<'currency'>;

const getRateDate = (message: string | undefined): string | null => {
  if (!message?.startsWith('Rates for ')) {
    return null;
  }

  return message.replace('Rates for ', '');
};

export const CurrencyPanel = ({ data: currency }: CurrencyPanelProps): React.JSX.Element => {
  const rates = currency?.rates ?? [];
  const rateDate = getRateDate(currency?.message);

  return (
    <Card className="dashboard-tile">
      <CardHeader>
        <CardTitle command={currency ? `rates --base ${currency.base.currency}` : 'rates'}>Currency</CardTitle>
        {rateDate ? <CardDescription>{rateDate}</CardDescription> : null}
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="flex items-baseline gap-[1ch]">
          <span className="glow text-2xl font-bold leading-none text-primary">{currency?.base.amount ?? '…'}</span>
          <span className="text-muted-foreground">{currency ? `${currency.base.currency} buys` : 'loading rates'}</span>
        </p>

        {currency?.status === 'error' || (currency && !rates.length) ? (
          <PanelMessage tone={currency.status === 'error' ? 'error' : 'warn'} message={currency.message} />
        ) : null}

        {rates.length ? (
          <ul className="space-y-1">
            {rates.map((rate) => (
              <li key={rate.currency} className="flex items-baseline gap-[1ch]">
                <span className="text-muted-foreground">{rate.currency}</span>
                <span className="leader" aria-hidden="true" />
                <span className="text-base font-bold tabular-nums">{rate.amount}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </CardContent>
    </Card>
  );
};
