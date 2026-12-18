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
    <Card>
      <CardHeader className="flex flex-wrap items-baseline justify-between gap-2">
        <CardTitle>Currency</CardTitle>
        <CardDescription>{getRateDate(currency?.message)}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-baseline justify-between text-primary">
          <p className="text-sm font-semibold">{currency?.base.currency ?? 'Loading rates…'}</p>
          <p className="text-2xl tracking-tight">{currency?.base.amount ?? '…'}</p>
        </div>

        {currency?.status === 'error' || (currency && !rates.length) ? <PanelMessage message={currency.message ?? 'No rates available.'} /> : null}

        <div className="grid gap-4">
          {rates.map((rate) => (
            <div key={rate.currency} className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">{rate.currency}</span>
              <span className="text-base">{rate.amount}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
