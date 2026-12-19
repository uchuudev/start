import { PanelMessage } from '@/components/dashboard/panel-message';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDateTime, formatRelative } from '@/lib/format';
import type { CardProps } from '@/cards/types';
import type { CalendarEvent } from '@/types/dashboard';

type NextEventsPanelProps = CardProps<'calendar'>;

const dayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });
const timeFormat = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });

const EventRow = ({ event, next }: { event: CalendarEvent; next: boolean }): React.JSX.Element => {
  const start = new Date(event.startsAt);

  return (
    <li className="flex gap-[1ch] py-1.5">
      <span className={next ? 'glow shrink-0 font-bold text-primary' : 'invisible shrink-0'} aria-hidden="true">
        &gt;
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-[1ch] text-xs">
          <time dateTime={event.startsAt} title={formatDateTime(event.startsAt)} className="truncate font-medium text-primary">
            {dayFormat.format(start)} {event.allDay ? '' : timeFormat.format(start)}
          </time>
          <span className="flex shrink-0 items-baseline gap-[1ch] text-muted-foreground">
            {event.allDay ? <Badge variant="secondary">all day</Badge> : null}
            {formatRelative(event.startsAt)}
          </span>
        </div>
        <p className={next ? 'truncate font-bold' : 'truncate font-medium'}>{event.title}</p>
        <p className="truncate text-xs text-muted-foreground">{event.location ? `@ ${event.location}` : 'no location'}</p>
      </div>
    </li>
  );
};

export const NextEventsPanel = ({ data: calendar }: NextEventsPanelProps): React.JSX.Element => (
  <Card className="dashboard-tile">
    <CardHeader>
      <CardTitle command="calendar --next" prompt=">">
        Next Events
      </CardTitle>
      <CardDescription>
        {calendar?.events.length ? `${calendar.events.length} upcoming` : 'Upcoming calendar events'}
      </CardDescription>
    </CardHeader>
    <CardContent className="sm:py-3">
      {calendar?.events.length ? (
        <ol className="divide-y divide-dashed">
          {calendar.events.map((event, index) => (
            <EventRow key={event.id} event={event} next={index === 0} />
          ))}
        </ol>
      ) : (
        <PanelMessage
          tone={calendar ? (calendar.status === 'error' ? 'error' : 'info') : 'info'}
          message={calendar ? (calendar.message ?? 'No upcoming events returned.') : 'Loading calendar events…'}
        />
      )}
    </CardContent>
  </Card>
);
