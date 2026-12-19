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
    weekday: 'short',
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
      <CardHeader>
        <CardTitle command="date --zones">Time</CardTitle>
        <CardDescription>{listLabels(clocks.map((clock) => clock.label))}</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-x-4 gap-y-5">
        {formatters.map((zone, index) => {
          const time = zone.time.format(now);
          return (
            <div key={`${index}-${zone.timeZone}`} className="min-w-0">
              <p className="truncate text-xs text-muted-foreground">
                <span className="font-bold uppercase text-foreground">{zone.label}</span> {zone.timeZone}
              </p>
              <p className="glow mt-2 text-4xl font-bold leading-none tabular-nums text-primary">
                {time.slice(0, 5)}
                <span className="text-xl font-medium opacity-75">{time.slice(5)}</span>
              </p>
              <p className="mt-2 text-sm">{zone.date.format(now)}</p>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};
