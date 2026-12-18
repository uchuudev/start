import { PanelMessage, PanelSkeleton } from '@/components/dashboard/panel-message';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDateTime, formatRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { CardProps } from '@/cards/types';
import type { WanikaniReviewBucket } from '@/types/dashboard';

type WanikaniPanelProps = CardProps<'wanikani'>;

const hourFormat = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

const Stat = ({ label, value, live }: { label: string; value: number; live: boolean }): React.JSX.Element => (
  <div className="flex-1 px-3 py-2.5">
    <p className="label">{label}</p>
    <p className={cn('readout mt-1 text-[2rem] font-medium leading-none', live ? 'text-primary' : 'text-muted-foreground')}>{value}</p>
  </div>
);

/** The next review waves as columns: height is the size of the wave, the label its local time. */
const Waves = ({ buckets }: { buckets: WanikaniReviewBucket[] }): React.JSX.Element => {
  const max = Math.max(...buckets.map((bucket) => bucket.count), 1);

  return (
    <ol className="flex min-h-24 flex-1 items-stretch gap-1.5" aria-label="Upcoming review waves">
      {buckets.map((bucket) => (
        <li
          key={bucket.availableAt}
          className="flex min-w-0 flex-1 flex-col items-center gap-1"
          title={`${bucket.count} reviews, ${formatDateTime(bucket.availableAt)}`}
        >
          <span className="readout text-[11px] font-medium">{bucket.count}</span>
          <span className="relative w-full flex-1" aria-hidden="true">
            <span
              className="absolute inset-x-0 bottom-0 min-h-0.5 rounded-t-[2px] bg-primary/70"
              style={{ height: `${(bucket.count / max) * 100}%` }}
            />
          </span>
          <span className="readout w-full truncate border-t pt-1 text-center text-[10px] text-muted-foreground">
            {hourFormat.format(new Date(bucket.availableAt))}
          </span>
        </li>
      ))}
    </ol>
  );
};

export const WanikaniPanel = ({ data: wanikani }: WanikaniPanelProps): React.JSX.Element => {
  const failed = wanikani?.status === 'error';
  const next = wanikani?.nextReviewsAt ?? wanikani?.upcomingReviews[0]?.availableAt;

  return (
    <Card>
      <CardHeader>
        <CardTitle>WaniKani</CardTitle>
        <CardDescription>
          {failed ? 'unavailable' : !wanikani ? 'connecting…' : wanikani.reviewsAvailable > 0 ? 'reviews due' : next ? `next ${formatRelative(next)}` : 'all clear'}
        </CardDescription>
      </CardHeader>
      {!wanikani || failed ? (
        <CardContent>
          {wanikani ? <PanelMessage tone="error" message={wanikani.message ?? 'WaniKani is unavailable.'} /> : <PanelSkeleton rows={3} />}
        </CardContent>
      ) : (
        <CardContent className="flex flex-col p-0">
          <div className="flex divide-x border-b">
            <Stat label="Reviews" value={wanikani.reviewsAvailable} live={wanikani.reviewsAvailable > 0} />
            <Stat label="Lessons" value={wanikani.lessonsAvailable} live={false} />
          </div>
          <div className="flex flex-1 flex-col gap-2 p-3">
            <p className="label">Next waves</p>
            {wanikani.upcomingReviews.length ? (
              <Waves buckets={wanikani.upcomingReviews} />
            ) : (
              <PanelMessage message={wanikani.message ?? 'No reviews scheduled.'} />
            )}
          </div>
        </CardContent>
      )}
    </Card>
  );
};
