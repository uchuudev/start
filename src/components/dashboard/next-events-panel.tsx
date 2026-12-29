import { PanelMessage } from '@/components/dashboard/panel-message';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDateTime, formatDays, formatRelative, formatRelativeDay } from '@/lib/format';
import type { CardProps } from '@/cards/types';
import type { CalendarEvent } from '@/types/dashboard';

type NextEventsPanelProps = CardProps<'calendar'>;

const EventRow = ({ event }: { event: CalendarEvent }): React.JSX.Element => (
  <div className="border-b pb-3 last:border-0 last:pb-0">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="line-clamp-2 text-sm font-bold">{event.title}</p>
        <p className="truncate text-xs text-muted-foreground">{event.location ?? 'No location'}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <Badge variant="ok">{event.allDay ? formatRelativeDay(event.firstDay) : formatRelative(event.startsAt)}</Badge>
        {event.allDay ? <Badge variant="secondary">all day</Badge> : null}
      </div>
    </div>
    <p className="mt-2 font-mono text-xs font-semibold text-primary">
      {event.allDay ? formatDays(event.firstDay, event.lastDay) : formatDateTime(event.startsAt)}
    </p>
  </div>
);

export const NextEventsPanel = ({ data: calendar }: NextEventsPanelProps): React.JSX.Element => (
  <Card className="dashboard-tile">
    <CardHeader>
      <div className="flex items-start justify-between gap-4">
        <div>
          <CardTitle>Next Events <span lang="ja">予定</span></CardTitle>
          <CardDescription>Upcoming calendar events</CardDescription>
        </div>
      </div>
    </CardHeader>
    <CardContent className="space-y-3">
      {calendar?.events.length ? <PanelMessage message={calendar.message} /> : null}
      {calendar?.events.length ? (
        calendar.events.map((event) => <EventRow key={`${event.id} ${event.startsAt}`} event={event} />)
      ) : (
        <PanelMessage message={calendar?.message ?? (calendar ? 'No upcoming events.' : 'Loading events…')} />
      )}
    </CardContent>
  </Card>
);
