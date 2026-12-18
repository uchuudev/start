import { CalendarDays } from 'lucide-react';

import { PanelMessage } from '@/components/dashboard/panel-message';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDateTime, formatRelative } from '@/lib/format';
import type { CardProps } from '@/cards/types';
import type { CalendarEvent } from '@/types/dashboard';

type NextEventsPanelProps = CardProps<'calendar'>;

const EventRow = ({ event }: { event: CalendarEvent }): React.JSX.Element => {
  const date = new Date(event.startsAt);
  return (
    <div className="flex items-center gap-3 py-3" title={formatDateTime(event.startsAt)}>
      <div className="w-14 shrink-0 border-r font-mono text-xs">
        <p className="font-bold text-primary">{date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</p>
        <p className="mt-1">{event.allDay ? 'All day' : date.toLocaleTimeString('en-GB', { timeStyle: 'short' })}</p>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{event.title}</p>
        {event.location && <p className="truncate text-xs text-muted-foreground">{event.location}</p>}
      </div>
      <span className="font-mono text-xs text-muted-foreground">{formatRelative(event.startsAt)}</span>
    </div>
  );
};

export const NextEventsPanel = ({ data: calendar }: NextEventsPanelProps): React.JSX.Element => (
  <Card className="dashboard-tile" data-status={calendar?.status}>
    <CardHeader>
      <CardTitle><CalendarDays aria-hidden="true" />Next events</CardTitle>
      <CardDescription>{calendar?.status === 'ready' && `${calendar.events.length} upcoming`}</CardDescription>
    </CardHeader>
    <CardContent className="divide-y">
      {calendar?.events.length ? (
        calendar.events.map((event) => <EventRow key={event.id} event={event} />)
      ) : (
        <PanelMessage message={calendar ? calendar.message ?? 'No upcoming events.' : 'Loading events…'} />
      )}
    </CardContent>
  </Card>
);
