import { PanelMessage, PanelSkeleton } from '@/components/dashboard/panel-message';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDateTime, formatRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { CardProps } from '@/cards/types';
import type { CalendarEvent } from '@/types/dashboard';

type NextEventsPanelProps = CardProps<'calendar'>;

const dayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: '2-digit' });
const timeFormat = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

const dayMs = 86_400_000;

const startOfDay = (date: Date): number => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** "Today", "Tomorrow" or "Fri 18", in the viewer's time zone. */
const dayLabel = (start: Date, now: Date): string => {
  const days = Math.round((startOfDay(start) - startOfDay(now)) / dayMs);
  if (days === 0) {
    return 'Today';
  }
  return days === 1 ? 'Tomorrow' : dayFormat.format(start);
};

const EventRow = ({ event }: { event: CalendarEvent }): React.JSX.Element => {
  const start = new Date(event.startsAt);
  const now = new Date();
  const soon = start.getTime() - now.getTime() < dayMs;

  return (
    <li
      className="grid grid-cols-[4.25rem_minmax(0,1fr)_auto] items-center gap-x-3 border-t px-3 py-1.5 first:border-t-0"
      title={formatDateTime(event.startsAt)}
    >
      <p className="readout leading-tight">
        <span className={cn('block text-[11px]', soon ? 'font-semibold text-foreground' : 'text-muted-foreground')}>{dayLabel(start, now)}</span>
        <span className={cn('block text-[13px] font-medium', soon ? 'text-primary' : 'text-foreground')}>
          {event.allDay ? 'all day' : timeFormat.format(start)}
        </span>
      </p>
      <p className="min-w-0 leading-tight">
        <span className="block truncate text-[13px] font-medium">{event.title}</span>
        <span className="block truncate text-[11px] text-muted-foreground">{event.location ?? event.calendar ?? '—'}</span>
      </p>
      <p className={cn('readout shrink-0 text-right text-[11px]', soon ? 'text-primary' : 'text-muted-foreground')}>{formatRelative(event.startsAt)}</p>
    </li>
  );
};

export const NextEventsPanel = ({ data: calendar }: NextEventsPanelProps): React.JSX.Element => {
  const events = calendar?.events ?? [];
  const failed = calendar?.status === 'error';

  return (
    <Card>
      <CardHeader>
        <CardTitle>Calendar</CardTitle>
        <CardDescription>{events.length ? `${events.length} upcoming` : failed ? 'unavailable' : calendar ? 'clear' : 'connecting…'}</CardDescription>
      </CardHeader>
      {events.length ? (
        <CardContent className="p-0">
          <ul className="py-1">
            {events.map((event) => (
              <EventRow key={event.id} event={event} />
            ))}
          </ul>
        </CardContent>
      ) : (
        <CardContent>
          {calendar ? (
            <PanelMessage tone={failed ? 'error' : 'info'} message={calendar.message ?? 'No upcoming events.'} />
          ) : (
            <PanelSkeleton rows={4} />
          )}
        </CardContent>
      )}
    </Card>
  );
};
