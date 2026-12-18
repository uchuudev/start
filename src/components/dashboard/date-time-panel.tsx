import { Clock3 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import type { ClientCardProps } from '@/cards/types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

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

const Dial = ({ time }: { time: string }): React.JSX.Element => {
  const [hours, minutes, seconds] = time.split(':').map(Number);
  return (
    <svg className="size-[74px] shrink-0" viewBox="-40 -40 80 80" aria-hidden="true" stroke="currentColor">
      <circle r="39" className="fill-background stroke-border" />
      {Array.from({ length: 60 }, (_, i) => (
        <path key={i} d={i % 5 ? 'M0 -35v2' : 'M0 -35v5'} transform={`rotate(${i * 6})`}
          className={i % 5 ? 'stroke-border' : 'stroke-muted-foreground'} />
      ))}
      <path strokeWidth="3" strokeLinecap="round" d="M0 0V-17" transform={`rotate(${hours * 30 + minutes / 2})`} />
      <path strokeWidth="2" strokeLinecap="round" d="M0 0V-26" transform={`rotate(${minutes * 6})`} />
      <path className="stroke-primary" d="M0 6V-32" transform={`rotate(${seconds * 6})`} />
      <circle r="2.5" className="fill-primary stroke-none" />
    </svg>
  );
};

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
        <CardTitle><Clock3 aria-hidden="true" />Time</CardTitle>
        <CardDescription>24H</CardDescription>
      </CardHeader>
      <CardContent className="divide-y">
        {formatters.map((zone, index) => {
          const time = zone.time.format(now);
          return (
            <div key={index} className="flex items-center gap-5 py-4">
              <Dial time={time} />
              <div className="min-w-0">
                <p className="font-mono text-xs font-bold uppercase tracking-wider text-primary">{zone.label}</p>
                <p className="font-mono text-4xl font-semibold tracking-tight">
                  {time.slice(0, 5)}<span className="text-2xl text-muted-foreground">{time.slice(5)}</span>
                </p>
                <p className="text-xs text-muted-foreground">{zone.date.format(now)}</p>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};
