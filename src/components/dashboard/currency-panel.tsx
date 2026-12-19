import { PanelMessage } from '@/components/dashboard/panel-message';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <CardTitle>Currency <span lang="ja">為替</span></CardTitle>
            {getRateDate(currency?.message) ? (
              <span className="font-mono text-xs font-semibold text-muted-foreground">{getRateDate(currency?.message)}</span>
            ) : null}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-md bg-muted/60 p-3">
          <p className="font-mono text-xs font-semibold uppercase text-muted-foreground">Base</p>
          <p className="mt-1 text-3xl font-extrabold">{currency?.base.amount ?? '…'}</p>
        </div>

        {currency?.status === 'error' || (currency && !rates.length) ? <PanelMessage message={currency.message ?? 'No rates available.'} /> : null}

        <div className="grid gap-2">
          {rates.map((rate) => (
            <div key={rate.currency} className="flex items-center justify-between border-b px-1 py-3 last:border-0">
              <span className="font-mono text-sm font-semibold">{rate.currency}</span>
              <span className="text-lg font-bold">{rate.amount}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
