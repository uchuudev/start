import { PanelMessage } from '@/components/dashboard/panel-message';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { SkeletonLines } from '@/components/ui/skeleton';
import { formatNumber, formatRelative } from '@/lib/format';
import type { CardProps } from '@/cards/types';

type WanikaniPanelProps = CardProps<'wanikani'>;

export const WanikaniPanel = ({ data: wanikani }: WanikaniPanelProps): React.JSX.Element => {
  const maxUpcoming = Math.max(...(wanikani?.upcomingReviews.map((item) => item.count) ?? [0]), 1);

  return (
    <Card className="dashboard-tile">
      <CardHeader>
        <CardTitle>WaniKani</CardTitle>
        <CardDescription>
          {wanikani?.nextReviewsAt && !wanikani.reviewsAvailable ? `Next reviews ${formatRelative(wanikani.nextReviewsAt)}` : 'Reviews'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!wanikani ? (
          <SkeletonLines lines={3} />
        ) : (
          <>
            <div className="flex items-end gap-10">
              <div>
                <p className="eyebrow">Due now</p>
                <p className="numeric mt-1 text-[2.75rem] font-light leading-none tracking-[-0.035em]">
                  {formatNumber(wanikani.reviewsAvailable)}
                </p>
              </div>
              <div>
                <p className="eyebrow">Lessons</p>
                <p className="numeric mt-1 text-2xl font-light leading-none tracking-[-0.02em] text-muted-foreground">
                  {formatNumber(wanikani.lessonsAvailable)}
                </p>
              </div>
            </div>

            {wanikani.upcomingReviews.length ? (
              <ul className="mt-7 space-y-3.5">
                {wanikani.upcomingReviews.map((bucket) => (
                  <li key={bucket.availableAt}>
                    <div className="numeric mb-1.5 flex items-baseline justify-between gap-3 text-[0.8125rem]">
                      <span className="text-muted-foreground">{formatRelative(bucket.availableAt)}</span>
                      <span className="font-medium">{formatNumber(bucket.count)}</span>
                    </div>
                    <Progress value={(bucket.count / maxUpcoming) * 100} />
                  </li>
                ))}
              </ul>
            ) : wanikani.message ? (
              <div className="mt-5">
                <PanelMessage tone={wanikani.status === 'error' ? 'problem' : 'note'} message={wanikani.message} />
              </div>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
};
