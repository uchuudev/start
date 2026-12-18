import { PanelMessage } from '@/components/dashboard/panel-message';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SkeletonLines } from '@/components/ui/skeleton';
import { formatDateTime, formatRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { CardProps } from '@/cards/types';
import type { CalendarEvent } from '@/types/dashboard';

type NextEventsPanelProps = CardProps<'calendar'>;

const dayFormatter = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const timeFormatter = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });

/** Events within the next day are the ones worth a glance: they get the accent. */
const isSoon = (iso: string): boolean => new Date(iso).getTime() - Date.now() < 86_400_000;

const EventRow = ({ event }: { event: CalendarEvent }): React.JSX.Element => {
  const start = new Date(event.startsAt);
  const soon = isSoon(event.startsAt);

  return (
    <li className="grid grid-cols-[4.75rem_minmax(0,1fr)] gap-x-4 py-3 first:pt-0 last:pb-0" title={formatDateTime(event.startsAt)}>
      <div className="numeric text-[0.8125rem] leading-6">
        <p className={cn('font-medium', soon ? 'text-primary' : 'text-foreground')}>{event.allDay ? 'All day' : timeFormatter.format(start)}</p>
        <p className="text-muted-foreground">{dayFormatter.format(start)}</p>
      </div>
      <div className="min-w-0">
        <div className="flex items-baseline justify-between gap-3">
          <p className="truncate text-[0.9375rem] font-medium leading-6">{event.title}</p>
          <p className={cn('numeric shrink-0 text-[0.8125rem]', soon ? 'text-primary' : 'text-muted-foreground')}>{formatRelative(event.startsAt)}</p>
        </div>
        <p className="truncate text-[0.8125rem] leading-6 text-muted-foreground">{event.location ?? event.calendar ?? ' '}</p>
      </div>
    </li>
  );
};

const describe = (calendar: NextEventsPanelProps['data']): string => {
  const count = calendar?.events.length ?? 0;
  return count ? `Next ${count === 1 ? 'event' : `${count} events`}` : 'Upcoming events';
};

export const NextEventsPanel = ({ data: calendar }: NextEventsPanelProps): React.JSX.Element => (
  <Card className="dashboard-tile">
    <CardHeader>
      <CardTitle>Calendar</CardTitle>
      <CardDescription>{describe(calendar)}</CardDescription>
    </CardHeader>
    <CardContent>
      {!calendar ? (
        <SkeletonLines lines={4} />
      ) : calendar.events.length ? (
        <ul className="divide-y divide-border/70">
          {calendar.events.map((event) => (
            <EventRow key={event.id} event={event} />
          ))}
        </ul>
      ) : (
        <PanelMessage
          tone={calendar.status === 'error' ? 'problem' : 'note'}
          message={calendar.message ?? 'Nothing coming up.'}
        />
      )}
    </CardContent>
  </Card>
);
