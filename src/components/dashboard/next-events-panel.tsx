import { CalendarDays, MapPin } from 'lucide-react';

import { PanelHeader } from '@/components/dashboard/panel-header';
import { PanelMessage } from '@/components/dashboard/panel-message';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateTime, formatRelative } from '@/lib/format';
import type { CardProps } from '@/cards/types';
import type { CalendarEvent } from '@/types/dashboard';

type NextEventsPanelProps = CardProps<'calendar'>;

const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const dayOfMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric' });
const timeOfDay = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });

const EventRow = ({ event }: { event: CalendarEvent }): React.JSX.Element => {
  const start = new Date(event.startsAt);

  return (
    <li className="flex items-center gap-3 rounded-3xl bg-muted p-2.5 pr-3">
      {/* A tear-off calendar leaf: weekday over the day of the month. */}
      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-peach-soft text-peach-ink" aria-hidden="true">
        <span className="text-[0.6875rem] font-bold leading-none">{weekday.format(start)}</span>
        <span className="mt-0.5 text-lg font-extrabold leading-none tabular-nums">{dayOfMonth.format(start)}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{event.title}</p>
        <p className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <time dateTime={event.startsAt} title={formatDateTime(event.startsAt)} className="shrink-0 font-bold text-sky-ink">
            {event.allDay ? 'All day' : timeOfDay.format(start)}
          </time>
          {event.location ? (
            <span className="flex min-w-0 items-center gap-0.5">
              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{event.location}</span>
            </span>
          ) : null}
        </p>
      </div>
      <Badge variant="default" className="shrink-0">
        {formatRelative(event.startsAt)}
      </Badge>
    </li>
  );
};

export const NextEventsPanel = ({ data: calendar }: NextEventsPanelProps): React.JSX.Element => (
  <Card className="dashboard-tile">
    <PanelHeader icon={CalendarDays} tone="peach" title="Next Events" description="Upcoming calendar events" />
    <CardContent>
      {calendar?.events.length ? (
        <ul className="space-y-2">
          {calendar.events.map((event) => (
            <EventRow key={event.id} event={event} />
          ))}
        </ul>
      ) : calendar ? (
        <PanelMessage
          tone={calendar.status === 'ready' ? 'calm' : 'notice'}
          message={calendar.message ?? 'Nothing coming up. The calendar is clear.'}
        />
      ) : (
        <div className="space-y-2" aria-busy="true" aria-label="Loading events">
          <Skeleton className="h-[4.25rem] rounded-3xl" />
          <Skeleton className="h-[4.25rem] rounded-3xl" />
          <Skeleton className="h-[4.25rem] rounded-3xl" />
        </div>
      )}
    </CardContent>
  </Card>
);
