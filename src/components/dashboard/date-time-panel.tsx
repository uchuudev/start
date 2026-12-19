import { useEffect, useMemo, useState } from 'react';

import type { ClientCardProps } from '@/cards/types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

/** "UK and Japan", "UK, Japan and US". */
const listLabels = (labels: readonly string[]): string =>
  labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${labels.at(-1)}` : (labels[0] ?? '');

const timeFormatter = (timeZone: string): Intl.DateTimeFormat =>
  new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone
  });

const dateFormatter = (timeZone: string): Intl.DateTimeFormat =>
  new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone
  });

export const DateTimePanel = ({ options: { clocks } }: ClientCardProps<'time'>): React.JSX.Element => {
  const [now, setNow] = useState(() => new Date());
  const formatters = useMemo(
    () =>
      clocks.map((clock) => ({
        ...clock,
        time: timeFormatter(clock.timeZone),
        date: dateFormatter(clock.timeZone)
      })),
    [clocks]
  );

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <Card className="dashboard-tile">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <CardTitle>Time</CardTitle>
            <CardDescription>{listLabels(clocks.map((clock) => clock.label))}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        {formatters.map((zone, index) => (
          <div key={`${index}-${zone.timeZone}`} className="rounded-md border bg-background p-4">
            <p className="font-mono text-xs font-semibold uppercase text-muted-foreground">{zone.label}</p>
            <p className="mt-2 font-mono text-3xl font-bold tabular-nums">{zone.time.format(now)}</p>
            <p className="mt-1 text-sm text-muted-foreground">{zone.date.format(now)}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
};
