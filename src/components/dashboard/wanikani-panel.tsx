import { PanelMessage } from '@/components/dashboard/panel-message';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { formatRelative } from '@/lib/format';
import type { CardProps } from '@/cards/types';
import type { WanikaniReviewBucket } from '@/types/dashboard';

type WanikaniPanelProps = CardProps<'wanikani'>;

export const WanikaniPanel = ({ data: wanikani }: WanikaniPanelProps): React.JSX.Element => {
  // The answer can be a few minutes old, so reviews that were still upcoming in it may be due by now.
  const now = Date.now();
  const isDue = (bucket: WanikaniReviewBucket): boolean => Date.parse(bucket.availableAt) <= now;
  const upcoming = wanikani?.upcomingReviews.filter((bucket) => !isDue(bucket)) ?? [];
  const nowDue = (wanikani?.upcomingReviews ?? []).filter(isDue).reduce((total, bucket) => total + bucket.count, 0);
  const reviews = wanikani?.reviewsAvailable === undefined ? undefined : wanikani.reviewsAvailable + nowDue;
  const maxUpcoming = Math.max(...upcoming.map((item) => item.count), 1);

  return (
    <Card className="dashboard-tile">
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle>WaniKani <span lang="ja">復習</span></CardTitle>
            <CardDescription>Reviews due now and next waves</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-x-10 gap-y-3 rounded-md bg-muted/60 p-3">
          <div>
            <p className="font-mono text-xs font-semibold uppercase text-muted-foreground">Reviews</p>
            <p className="mt-2 text-5xl font-extrabold">{reviews ?? (wanikani ? 'Unknown' : '…')}</p>
          </div>
          <div>
            <p className="font-mono text-xs font-semibold uppercase text-muted-foreground">Lessons</p>
            <p className="mt-2 text-5xl font-extrabold">{wanikani?.lessonsAvailable ?? (wanikani ? 'Unknown' : '…')}</p>
          </div>
        </div>

        {upcoming.length ? (
          <div className="space-y-3">
            {upcoming.map((bucket) => (
              <div key={bucket.availableAt}>
                <div className="mb-1 flex items-center justify-between gap-3 text-xs">
                  <span className="font-mono text-muted-foreground">{formatRelative(bucket.availableAt)}</span>
                  <span className="font-mono font-semibold">{bucket.count}</span>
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
