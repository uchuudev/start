import { useEffect, useMemo, useState } from 'react';
import { Clock3, Moon, Sun } from 'lucide-react';

import type { ClientCardProps } from '@/cards/types';
import { PanelHeader } from '@/components/dashboard/panel-header';
import { Card, CardContent } from '@/components/ui/card';
import { isDaytime } from '@/lib/greeting';
import { cn } from '@/lib/utils';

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
      <PanelHeader icon={Clock3} tone="sky" title="Time" description={listLabels(clocks.map((clock) => clock.label))} />
      <CardContent className="grid grid-cols-[repeat(auto-fit,minmax(8.75rem,1fr))] gap-3">
        {formatters.map((zone, index) => {
          const time = zone.time.format(now);
          const day = isDaytime(now, zone.timeZone);
          const DayIcon = day ? Sun : Moon;

          return (
            // Day or night there: a warm tile with a sun, or a dusky one with a moon.
            <div
              key={`${index}-${zone.timeZone}`}
              className={cn('rounded-3xl p-4', day ? 'bg-peach-soft' : 'bg-lavender-soft')}
              data-daytime={day}
            >
              <p className={cn('flex items-center justify-between gap-2 text-sm font-bold', day ? 'text-peach-ink' : 'text-lavender-ink')}>
                <span className="truncate">{zone.label}</span>
                <DayIcon className="h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
              </p>
              <p className="mt-2 whitespace-nowrap font-extrabold tabular-nums leading-none">
                <span className="text-[2rem] sm:text-4xl">{time.slice(0, 5)}</span>
                <span className="ml-0.5 text-base text-foreground/55">{time.slice(5)}</span>
              </p>
              <p className="mt-2 text-sm font-medium text-foreground/70">{zone.date.format(now)}</p>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};
