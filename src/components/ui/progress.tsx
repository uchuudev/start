import * as React from 'react';

import { cn } from '@/lib/utils';

const fills = {
  sky: 'bg-sky',
  peach: 'bg-peach',
  lavender: 'bg-lavender',
  rose: 'bg-rose'
} as const;

export type ProgressTone = keyof typeof fills;

type ProgressProps = React.HTMLAttributes<HTMLDivElement> & {
  value: number;
  /** Fill colour; sky by default. */
  tone?: ProgressTone;
};

const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(({ className, value, tone = 'sky', ...props }, ref) => {
  const clamped = Math.min(100, Math.max(0, value));

  return (
    <div
      ref={ref}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      className={cn('h-2.5 overflow-hidden rounded-full bg-foreground/8', className)}
      {...props}
    >
      <div className={cn('h-full rounded-full transition-[width] duration-500', fills[tone])} style={{ width: `${clamped}%` }} />
    </div>
  );
});
Progress.displayName = 'Progress';

export { Progress };
