import { Clock3, Moon, Sun } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import type { ClientCardProps } from '@/cards/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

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

function ClockFace({ hour, minute }: { hour: number; minute: number }): React.JSX.Element {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" className="mx-auto my-5 size-24">
      <circle cx="50" cy="50" r="49" fill="var(--card)" />
      {Array.from({ length: 12 }, (_, i) => (
        <circle key={i} cx="50" cy="10" r={i % 3 ? 1.5 : 2.5} fill="var(--muted-foreground)" transform={`rotate(${i * 30} 50 50)`} />
      ))}
      <g stroke="currentColor" strokeLinecap="round">
        <path d="M50 50V29" strokeWidth="6" transform={`rotate(${hour * 30 + minute / 2} 50 50)`} />
        <path d="M50 50V18" strokeWidth="4" transform={`rotate(${minute * 6} 50 50)`} />
      </g>
      <circle cx="50" cy="50" r="4" fill="#ef996c" />
    </svg>
  );
}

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
      <CardHeader className="flex-row items-center justify-between gap-3">
        <CardTitle><Clock3 aria-hidden="true" />Time</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-3">
        {formatters.map((zone, index) => {
          const time = zone.time.format(now);
          const hour = Number(time.slice(0, 2));
          const day = hour >= 6 && hour < 18;
          const Icon = day ? Sun : Moon;
          return (
            <div key={`${index}-${zone.timeZone}`} className={`rounded-2xl px-2 py-6 text-center ${day ? 'bg-(--blue)' : 'bg-secondary'}`}>
              <p className="flex items-center justify-center gap-2 text-sm font-bold">
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{zone.label}</span>
              </p>
              <ClockFace hour={hour} minute={Number(time.slice(3, 5))} />
              <p className="my-2 text-3xl font-bold tracking-tight tabular-nums">
                {time.slice(0, 5)}<span className="text-base">{time.slice(5)}</span>
              </p>
              <p className="text-xs">{zone.date.format(now)}</p>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};
