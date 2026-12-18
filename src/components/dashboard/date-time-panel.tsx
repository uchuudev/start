import { useEffect, useMemo, useState } from 'react';

import type { ClientCardProps } from '@/cards/types';
import { Card } from '@/components/ui/card';
import { Landscape } from './landscape';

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
    <Card className="relative isolate overflow-hidden rounded-3xl bg-muted">
      <Landscape />
      <h2 className="sr-only">Time</h2>
      <div className="relative grid grid-cols-2 gap-x-4 gap-y-8 px-5 pt-7 pb-28 sm:w-2/3 sm:p-9 lg:w-3/5 lg:p-12">
        {formatters.map((zone, index) => {
          const time = zone.time.format(now);
          return (
            <div key={`${index}-${zone.timeZone}`}>
              <p className="text-sm font-semibold text-primary">{zone.label}</p>
              <p className="my-2 text-[clamp(2rem,5.4vw,4.75rem)] leading-none font-light tracking-[-0.055em] max-sm:text-[9vw]">
                {time.slice(0, 5)}
                <span className="ml-[0.28em] text-[0.34em] tracking-normal text-muted-foreground">
                  <span className="sr-only">:</span>{time.slice(6)}
                </span>
              </p>
              <p className="text-xs text-muted-foreground lg:text-sm">{zone.date.format(now)}</p>
            </div>
          );
        })}
      </div>
    </Card>
  );
};
