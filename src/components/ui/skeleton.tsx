import { cn } from '@/lib/utils';

type SkeletonProps = React.HTMLAttributes<HTMLDivElement>;

const Skeleton = ({ className, ...props }: SkeletonProps): React.JSX.Element => (
  <div className={cn('animate-pulse rounded-2xl bg-sky-soft', className)} aria-hidden="true" {...props} />
);

export { Skeleton };
