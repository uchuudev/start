import { PanelMessage } from '@/components/dashboard/panel-message';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatRelative } from '@/lib/format';
import type { CardProps } from '@/cards/types';
import type { CalendarEvent } from '@/types/dashboard';

type NextEventsPanelProps = CardProps<'calendar'>;

const EventRow = ({ event }: { event: CalendarEvent }): React.JSX.Element => (
  <div className="flex items-center gap-4">
    <time dateTime={event.startsAt} className="w-14 shrink-0 text-center text-primary">
      <span className="block text-xs">{new Date(event.startsAt).toLocaleDateString('en-GB', { month: 'short' })}</span>
      <span className="text-2xl">{new Date(event.startsAt).getDate()}</span>
    </time>
    <div className="min-w-0 border-l pl-4">
      <p className="text-sm font-semibold">{event.title}</p>
      <p className="text-xs leading-5 text-muted-foreground">
        {event.allDay ? 'All day' : new Date(event.startsAt).toLocaleTimeString('en-GB', { timeStyle: 'short' })}
        {' · '}{formatRelative(event.startsAt)}
        {event.location && ` · ${event.location}`}
      </p>
    </div>
  </div>
);

export const NextEventsPanel = ({ data: calendar }: NextEventsPanelProps): React.JSX.Element => (
  <Card>
    <CardHeader className="flex flex-wrap items-baseline justify-between gap-2">
      <CardTitle>Next Events</CardTitle>
    </CardHeader>
    <CardContent className="space-y-5">
      {calendar?.events.length ? (
        calendar.events.map((event) => <EventRow key={event.id} event={event} />)
      ) : (
        <PanelMessage message={calendar?.message ?? (calendar ? 'No upcoming events.' : 'Loading events…')} />
      )}
    </CardContent>
  </Card>
);
