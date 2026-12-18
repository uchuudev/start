import { Coins } from 'lucide-react';

import { PanelHeader } from '@/components/dashboard/panel-header';
import { PanelMessage } from '@/components/dashboard/panel-message';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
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
      <PanelHeader
        icon={Coins}
        tone="sky"
        title="Currency"
        description={currency ? `What ${currency.base.amount} buys` : 'Exchange rates'}
        aside={rateDate ? <Badge variant="outline">{rateDate}</Badge> : null}
      />
      {currency ? (
        <CardContent className="space-y-3">
          {currency.status === 'error' || !rates.length ? <PanelMessage message={currency.message} /> : null}

          {rates.length ? (
            <ul className="space-y-2">
              {rates.map((rate) => (
                <li key={rate.currency} className="flex items-center justify-between gap-3 rounded-3xl bg-muted p-2.5 pr-4">
                  <span className="flex h-10 min-w-14 items-center justify-center rounded-2xl bg-card px-2.5 text-sm font-extrabold text-sky-ink">
                    {rate.currency}
                  </span>
                  <span className="text-xl font-extrabold tabular-nums">{rate.amount}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </CardContent>
      ) : (
        <CardContent className="space-y-2" aria-busy="true" aria-label="Loading rates">
          <Skeleton className="h-[3.75rem] rounded-3xl" />
          <Skeleton className="h-[3.75rem] rounded-3xl" />
          <Skeleton className="h-[3.75rem] rounded-3xl" />
        </CardContent>
      )}
    </Card>
  );
};
