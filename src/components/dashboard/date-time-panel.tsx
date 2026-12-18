import { useEffect, useMemo, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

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
    hourCycle: 'h23',
    timeZone
  });

const dateFormatter = (timeZone: string): Intl.DateTimeFormat =>
  new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    timeZone
  });

const offsetFormatter = (timeZone: string): Intl.DateTimeFormat =>
  new Intl.DateTimeFormat('en-GB', { timeZone, timeZoneName: 'shortOffset' });

const part = (parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string =>
  parts.find((entry) => entry.type === type)?.value ?? '';

/** "UTC+9", "UTC−5", "UTC" from the formatter's "GMT+9". */
const utcOffset = (formatter: Intl.DateTimeFormat, now: Date): string =>
  part(formatter.formatToParts(now), 'timeZoneName').replace('GMT', 'UTC').replace('-', '−');

/** Daylight, roughly: 06:00 to 18:00 local time. */
const dayStart = 6;
const dayEnd = 18;

/**
 * Where the clock is in its day: a 24-hour track with the daylight hours lit and a marker at the
 * local time. Two of these under each other show at a glance who is awake.
 */
const DayBar = ({ minutes }: { minutes: number }): React.JSX.Element => (
  <div className="relative h-1.5 rounded-full bg-track" aria-hidden="true">
    <div
      className="absolute inset-y-0 rounded-full bg-primary/30"
      style={{ left: `${(dayStart / 24) * 100}%`, width: `${((dayEnd - dayStart) / 24) * 100}%` }}
    />
    <div
      className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-foreground"
      style={{ left: `${(minutes / 1440) * 100}%` }}
    />
  </div>
);

export const DateTimePanel = ({ options: { clocks } }: ClientCardProps<'time'>): React.JSX.Element => {
  const [now, setNow] = useState(() => new Date());
  const formatters = useMemo(
    () =>
      clocks.map((clock) => ({
        ...clock,
        time: timeFormatter(clock.timeZone),
        date: dateFormatter(clock.timeZone),
        offset: offsetFormatter(clock.timeZone)
      })),
    [clocks]
  );

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Time</CardTitle>
        <CardDescription>{listLabels(clocks.map((clock) => clock.label))}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col p-0">
        {formatters.map((zone, index) => {
          const parts = zone.time.formatToParts(now);
          const hour = part(parts, 'hour');
          const minute = part(parts, 'minute');
          const isDay = Number(hour) >= dayStart && Number(hour) < dayEnd;
          const DayIcon = isDay ? Sun : Moon;

          return (
            <div
              key={`${index}-${zone.timeZone}`}
              className="flex flex-1 flex-col justify-center gap-2 border-t px-3 py-3 first:border-t-0"
              data-clock={zone.label}
            >
              <div className="flex items-center justify-between gap-3">
                <p className="label flex min-w-0 items-center gap-1.5">
                  <DayIcon className={isDay ? 'h-3 w-3 shrink-0 text-warn' : 'h-3 w-3 shrink-0 text-primary'} aria-hidden="true" />
                  <span className="truncate font-semibold text-foreground">{zone.label}</span>
                  <span className="shrink-0 normal-case tracking-normal">{utcOffset(zone.offset, now)}</span>
                </p>
                <p className="readout shrink-0 text-xs text-muted-foreground">{zone.date.format(now)}</p>
              </div>
              {/* Sighted users get the split time; the full time is one accessible string. */}
              <p className="readout flex items-baseline leading-none" aria-label={zone.time.format(now)} role="img">
                <span className="text-[2.5rem] font-medium" aria-hidden="true">
                  {hour}
                  <span className="text-muted-foreground">:</span>
                  {minute}
                </span>
                <span className="ml-1.5 text-lg text-muted-foreground" aria-hidden="true">
                  {part(parts, 'second')}
                </span>
              </p>
              <DayBar minutes={Number(hour) * 60 + Number(minute)} />
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};
