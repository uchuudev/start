import { useEffect, useMemo, useState } from 'react';

import type { ClientCardProps } from '@/cards/types';
import { Tokyo } from './tokyo';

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
    <section className="clocks" aria-label="Time">
      <Tokyo />
      {formatters.map((zone, index) => {
        const time = zone.time.format(now);
        return (
          <div key={`${index}-${zone.timeZone}`} className="clock">
            <p className="font-mono text-xs font-bold uppercase tracking-widest">
              {zone.label}
              {zone.timeZone === 'Asia/Tokyo' && <span lang="ja">東京</span>}
              {zone.timeZone === 'Europe/London' && <span lang="ja">ロンドン</span>}
            </p>
            <p className="digits">{time.slice(0, 5)}<small>{time.slice(5)}</small></p>
            <p className="text-sm text-muted-foreground">{zone.date.format(now)}</p>
          </div>
        );
      })}
    </section>
  );
};
