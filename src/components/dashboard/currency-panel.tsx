import { ArrowLeftRight } from 'lucide-react';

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
    <Card className="dashboard-tile" data-status={currency?.status}>
      <CardHeader>
        <CardTitle><ArrowLeftRight aria-hidden="true" />Currency</CardTitle>
        <CardDescription>{getRateDate(currency?.message)}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between border-b py-3 font-mono text-primary">
          <span className="text-sm font-semibold">{currency?.base.currency} · BASE</span>
          <strong className="text-2xl">{currency?.base.amount ?? '…'}</strong>
        </div>
        {currency && (currency.status === 'error' || !rates.length) ? <PanelMessage message={currency.message ?? 'No rates available.'} /> : null}
        <div className="divide-y">
          {rates.map((rate) => (
            <div key={rate.currency} className="flex items-center justify-between gap-3 py-2.5 font-mono">
              <span className="text-sm text-muted-foreground">{rate.currency}</span>
              <strong>{rate.amount}</strong>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
