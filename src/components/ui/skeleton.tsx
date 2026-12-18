import { cn } from '@/lib/utils';

type SkeletonProps = React.HTMLAttributes<HTMLDivElement>;

/** A soft placeholder line while a card loads. */
const Skeleton = ({ className, ...props }: SkeletonProps): React.JSX.Element => (
  <div className={cn('h-4 animate-pulse rounded-sm bg-track', className)} aria-hidden="true" {...props} />
);

/** A few placeholder lines of uneven length, for a card whose data has not arrived yet. */
const SkeletonLines = ({ lines = 3, className }: { lines?: number; className?: string }): React.JSX.Element => (
  <div className={cn('space-y-4', className)} role="status" aria-label="Loading">
    {Array.from({ length: lines }, (_, index) => (
      <Skeleton key={index} style={{ width: `${[72, 54, 64, 46][index % 4]}%` }} />
    ))}
  </div>
);

export { Skeleton, SkeletonLines };
