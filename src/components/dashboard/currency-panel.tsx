import { ArrowRightLeft } from 'lucide-react';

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

  return (
    <Card className="dashboard-tile">
      <CardHeader className="flex-row items-center justify-between gap-3">
        <CardTitle><ArrowRightLeft aria-hidden="true" />Currency</CardTitle>
        <CardDescription className="min-w-0 truncate text-right text-xs">{getRateDate(currency?.message)}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between rounded-2xl bg-(--mint) px-4 py-4 text-(--green)">
          <p className="text-sm font-bold">Base · {currency?.base.currency}</p>
          <p className="text-2xl font-extrabold">{currency?.base.amount ?? '…'}</p>
        </div>

        {currency?.status === 'error' || (currency && !rates.length) ? <PanelMessage message={currency.message} /> : null}

        <div className="grid divide-y">
          {rates.map((rate) => (
            <div key={rate.currency} className="flex items-center justify-between px-4 py-4">
              <span className="text-sm font-semibold">{rate.currency}</span>
              <span className="text-lg font-bold">{rate.amount}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
