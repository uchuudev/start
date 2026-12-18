import { PanelMessage } from '@/components/dashboard/panel-message';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { formatRelative } from '@/lib/format';
import type { CardProps } from '@/cards/types';

type WanikaniPanelProps = CardProps<'wanikani'>;

export const WanikaniPanel = ({ data: wanikani }: WanikaniPanelProps): React.JSX.Element => {
  const maxUpcoming = Math.max(...(wanikani?.upcomingReviews.map((item) => item.count) ?? [0]), 1);

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-baseline justify-between gap-2">
        <CardTitle>WaniKani</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-10">
          <div>
            <p className="text-3xl text-primary">{wanikani?.reviewsAvailable ?? '—'}</p>
            <p className="text-sm text-muted-foreground">Reviews</p>
          </div>
          <div>
            <p className="text-3xl">{wanikani?.lessonsAvailable ?? '—'}</p>
            <p className="text-sm text-muted-foreground">Lessons</p>
          </div>
        </div>

        {wanikani?.upcomingReviews.length ? (
          <div className="space-y-3">
            {wanikani.upcomingReviews.map((bucket) => (
              <div key={bucket.availableAt}>
                <div className="mb-1 flex items-center justify-between gap-3 text-xs">
                  <span className="text-muted-foreground">{formatRelative(bucket.availableAt)}</span>
                  <span className="font-semibold">{bucket.count}</span>
                </div>
                <Progress value={(bucket.count / maxUpcoming) * 100} />
              </div>
            ))}
          </div>
        ) : (
          <PanelMessage message={wanikani?.message ?? (wanikani ? 'No upcoming reviews.' : 'Loading reviews…')} />
        )}
      </CardContent>
    </Card>
  );
};
