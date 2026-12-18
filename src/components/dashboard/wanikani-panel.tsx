import { BookOpen } from 'lucide-react';

import { PanelMessage } from '@/components/dashboard/panel-message';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { formatRelative } from '@/lib/format';
import type { CardProps } from '@/cards/types';

type WanikaniPanelProps = CardProps<'wanikani'>;

export const WanikaniPanel = ({ data: wanikani }: WanikaniPanelProps): React.JSX.Element => {
  const maxUpcoming = Math.max(...(wanikani?.upcomingReviews.map((item) => item.count) ?? [0]), 1);

  return (
    <Card className="dashboard-tile">
      <CardHeader className="flex-row items-center justify-between gap-3">
        <CardTitle><BookOpen aria-hidden="true" />WaniKani</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="rounded-2xl bg-secondary py-5 text-secondary-foreground">
            <p className="text-4xl font-bold">{wanikani?.reviewsAvailable ?? '…'}</p>
            <p className="text-sm font-semibold">Reviews</p>
          </div>
          <div className="rounded-2xl bg-accent py-5 text-accent-foreground">
            <p className="text-4xl font-bold">{wanikani?.lessonsAvailable ?? '…'}</p>
            <p className="text-sm font-semibold">Lessons</p>
          </div>
        </div>

        {wanikani?.upcomingReviews.length ? (
          <div className="space-y-5">
            <p className="text-sm font-bold">Upcoming reviews</p>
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
          <PanelMessage message={wanikani ? wanikani.message ?? 'No upcoming reviews.' : 'Loading reviews…'} />
        )}
      </CardContent>
    </Card>
  );
};
