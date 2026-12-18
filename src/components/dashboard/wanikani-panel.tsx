import { BookOpenText } from 'lucide-react';

import { PanelHeader } from '@/components/dashboard/panel-header';
import { PanelMessage } from '@/components/dashboard/panel-message';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { formatRelative } from '@/lib/format';
import type { CardProps } from '@/cards/types';

type WanikaniPanelProps = CardProps<'wanikani'>;

export const WanikaniPanel = ({ data: wanikani }: WanikaniPanelProps): React.JSX.Element => {
  const maxUpcoming = Math.max(...(wanikani?.upcomingReviews.map((item) => item.count) ?? [0]), 1);
  const reviews = wanikani?.reviewsAvailable ?? 0;

  return (
    <Card className="dashboard-tile">
      <PanelHeader icon={BookOpenText} tone="lavender" title="WaniKani" description="Reviews due now and next waves" />
      {wanikani ? (
        <CardContent className="space-y-5">
          <div className="flex items-end justify-between gap-4 rounded-3xl bg-lavender-soft p-4 sm:p-5">
            <div>
              <p className="text-5xl font-extrabold leading-none tabular-nums">{reviews}</p>
              <p className="mt-2 text-sm font-bold text-lavender-ink">
                {wanikani.status === 'ready' && reviews === 0 ? 'All caught up' : reviews === 1 ? 'review ready' : 'reviews ready'}
              </p>
            </div>
            <span lang="ja" className="select-none text-5xl font-extrabold leading-none text-lavender-ink/25" aria-hidden="true">
              復習
            </span>
          </div>

          {wanikani.upcomingReviews.length ? (
            <ul className="space-y-3">
              {wanikani.upcomingReviews.map((bucket) => (
                <li key={bucket.availableAt}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium text-muted-foreground">{formatRelative(bucket.availableAt)}</span>
                    <span className="font-extrabold tabular-nums">{bucket.count}</span>
                  </div>
                  <Progress value={(bucket.count / maxUpcoming) * 100} tone="lavender" aria-label={`${bucket.count} reviews`} />
                </li>
              ))}
            </ul>
          ) : (
            <PanelMessage message={wanikani.message} />
          )}
        </CardContent>
      ) : (
        <CardContent className="space-y-4" aria-busy="true" aria-label="Loading reviews">
          <Skeleton className="h-28 rounded-3xl" />
          <Skeleton className="h-8" />
          <Skeleton className="h-8" />
        </CardContent>
      )}
    </Card>
  );
};
