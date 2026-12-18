import { BookOpen } from 'lucide-react';

import { PanelMessage } from '@/components/dashboard/panel-message';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { formatRelative } from '@/lib/format';
import type { CardProps } from '@/cards/types';

type WanikaniPanelProps = CardProps<'wanikani'>;

export const WanikaniPanel = ({ data: wanikani }: WanikaniPanelProps): React.JSX.Element => {
  const maxUpcoming = Math.max(...(wanikani?.upcomingReviews.map((item) => item.count) ?? [0]), 1);

  return (
    <Card className="dashboard-tile" data-status={wanikani?.status}>
      <CardHeader>
        <CardTitle><BookOpen aria-hidden="true" />WaniKani</CardTitle>
        <CardDescription>Study queue</CardDescription>
      </CardHeader>
      <CardContent>
        {!wanikani || wanikani.status === 'error' ? (
          <PanelMessage message={wanikani ? wanikani.message ?? 'Reviews unavailable.' : 'Loading reviews…'} />
        ) : (
          <>
            <div className="grid grid-cols-2 divide-x border-b py-4 font-mono">
              <div>
                <p className="text-xs uppercase text-muted-foreground">Reviews</p>
                <strong className="text-4xl text-primary">{wanikani.reviewsAvailable}</strong>
              </div>
              <div className="pl-5">
                <p className="text-xs uppercase text-muted-foreground">Lessons</p>
                <strong className="text-4xl">{wanikani.lessonsAvailable}</strong>
              </div>
            </div>
            <p className="pt-4 pb-2 font-mono text-xs uppercase tracking-wider text-muted-foreground">Upcoming reviews</p>
            {wanikani.upcomingReviews.map((bucket) => (
              <div key={bucket.availableAt} className="flex items-center gap-3 py-1.5 font-mono text-xs">
                <span className="w-24 shrink-0">{formatRelative(bucket.availableAt)}</span>
                <Progress className="flex-1" value={(bucket.count / maxUpcoming) * 100} />
                <strong className="w-8 text-right">{bucket.count}</strong>
              </div>
            ))}
            {!wanikani.upcomingReviews.length && <PanelMessage message={wanikani.message ?? 'No upcoming reviews.'} />}
          </>
        )}
      </CardContent>
    </Card>
  );
};
