import { PanelMessage } from '@/components/dashboard/panel-message';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { formatRelative } from '@/lib/format';
import type { CardProps } from '@/cards/types';

type WanikaniPanelProps = CardProps<'wanikani'>;

export const WanikaniPanel = ({ data: wanikani }: WanikaniPanelProps): React.JSX.Element => {
  const maxUpcoming = Math.max(...(wanikani?.upcomingReviews.map((item) => item.count) ?? [0]), 1);
  const due = wanikani?.reviewsAvailable ?? 0;

  return (
    <Card className="dashboard-tile">
      <CardHeader>
        <CardTitle command="wanikani --reviews">WaniKani</CardTitle>
        <CardDescription>{wanikani?.status === 'ready' ? `${wanikani.lessonsAvailable} lessons` : 'Reviews due'}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-end justify-between gap-[2ch]">
          <p className="flex items-baseline gap-[1ch]">
            <span className="glow text-5xl font-bold leading-none tabular-nums text-primary">{wanikani ? due : '--'}</span>
            <span className="text-muted-foreground">reviews due</span>
          </p>
          {wanikani?.status === 'ready' ? (
            due > 0 ? (
              <Badge variant="warn">TODO</Badge>
            ) : (
              <Badge variant="ok"> OK </Badge>
            )
          ) : null}
        </div>

        {wanikani?.upcomingReviews.length ? (
          <ul className="space-y-1 border-t pt-3">
            {wanikani.upcomingReviews.map((bucket) => (
              <li key={bucket.availableAt} className="flex items-center gap-[1ch]">
                <span className="w-[13ch] shrink-0 truncate text-xs text-muted-foreground">{formatRelative(bucket.availableAt)}</span>
                <Progress className="flex-1" value={(bucket.count / maxUpcoming) * 100} aria-label={`Reviews ${formatRelative(bucket.availableAt)}`} />
                <span className="w-[4ch] shrink-0 text-right font-bold tabular-nums">{bucket.count}</span>
              </li>
            ))}
          </ul>
        ) : (
          <PanelMessage
            tone={wanikani ? (wanikani.status === 'error' ? 'error' : 'info') : 'info'}
            message={wanikani ? wanikani.message : 'Loading WaniKani reviews…'}
          />
        )}
      </CardContent>
    </Card>
  );
};
