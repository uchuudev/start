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
    day: 'numeric',
    month: 'short',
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
        <CardTitle>Time</CardTitle>
        <CardDescription>{listLabels(clocks.map((clock) => clock.label))}</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-x-6 gap-y-7">
        {formatters.map((zone, index) => {
          // "09:41:07": hours and minutes are the figure, seconds a quiet suffix.
          const time = zone.time.format(now);
          const cut = time.lastIndexOf(':');
          return (
            <div key={`${index}-${zone.timeZone}`} className="min-w-0">
              <p className="eyebrow truncate">{zone.label}</p>
              <p className="numeric mt-1 whitespace-nowrap text-[2.75rem] font-light leading-none tracking-[-0.035em]">
                <time dateTime={now.toISOString()}>
                  {time.slice(0, cut)}
                  <span className="ml-1 text-base font-normal tracking-normal text-faint">{time.slice(cut + 1)}</span>
                </time>
              </p>
              <p className="mt-2 truncate text-[0.8125rem] text-muted-foreground">{zone.date.format(now)}</p>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};
