import { PanelMessage } from '@/components/dashboard/panel-message';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SkeletonLines } from '@/components/ui/skeleton';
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
        <CardTitle>Currency</CardTitle>
        {rateDate ? <CardDescription>{rateDate}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        {!currency ? (
          <SkeletonLines lines={3} />
        ) : (
          <>
            <p className="eyebrow">
              <span className="numeric font-medium text-foreground">{currency.base.amount}</span>
              <span className="ml-1.5">{currency.base.currency} buys</span>
            </p>

            {rates.length ? (
              <dl className="mt-3 divide-y divide-border/70">
                {rates.map((rate) => (
                  <div key={rate.currency} className="flex items-baseline justify-between gap-4 py-2.5 last:pb-0">
                    <dt className="text-[0.8125rem] tracking-wide text-muted-foreground">{rate.currency}</dt>
                    <dd className="numeric text-2xl font-light tracking-[-0.02em]">{rate.amount}</dd>
                  </div>
                ))}
              </dl>
            ) : null}

            {currency.status === 'error' || !rates.length ? (
              <div className="mt-4">
                <PanelMessage tone={currency.status === 'error' ? 'problem' : 'note'} message={currency.message} />
              </div>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
};
