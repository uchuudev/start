import { useEffect, useState } from 'react';
import { MoonStar, Sun, Sunrise, Sunset, type LucideIcon } from 'lucide-react';

import { greetingFor, type DayPart } from '@/lib/greeting';
import { cn } from '@/lib/utils';

const looks: Record<DayPart, { icon: LucideIcon; className: string }> = {
  morning: { icon: Sunrise, className: 'bg-peach-soft text-peach-ink' },
  afternoon: { icon: Sun, className: 'bg-sky-soft text-sky-ink' },
  evening: { icon: Sunset, className: 'bg-peach-soft text-peach-ink' },
  night: { icon: MoonStar, className: 'bg-lavender-soft text-lavender-ink' }
};

const dateFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDateFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** "Good morning" by the browser's clock, with today's date. Presentational only. */
export const Greeting = (): React.JSX.Element => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const greeting = greetingFor(now);
  const { icon: Icon, className } = looks[greeting.part];

  return (
    <div className="flex min-w-0 items-center gap-3 sm:gap-4" data-day-part={greeting.part}>
      <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-full panel-shadow sm:h-14 sm:w-14', className)}>
        <Icon className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={2.25} aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold leading-[1.1] sm:text-4xl">{greeting.text}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-medium text-muted-foreground sm:text-base">
          <span className="sm:hidden">{shortDateFormat.format(now)}</span>
          <span className="hidden sm:inline">{dateFormat.format(now)}</span>
          <span lang="ja" className="rounded-full bg-card/70 px-2.5 py-0.5 text-xs font-bold text-foreground/80 sm:text-sm">
            {greeting.japanese}
          </span>
        </p>
      </div>
    </div>
  );
};
