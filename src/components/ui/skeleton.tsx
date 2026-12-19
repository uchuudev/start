import { cn } from '@/lib/utils';

type SkeletonProps = React.HTMLAttributes<HTMLDivElement>;

/** A placeholder block (static: nothing pulses on a terminal). */
const Skeleton = ({ className, ...props }: SkeletonProps): React.JSX.Element => (
  <div className={cn('bg-muted', className)} {...props} />
);

export { Skeleton };
