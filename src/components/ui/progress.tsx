import * as React from 'react';

import { cn } from '@/lib/utils';

type ProgressProps = React.HTMLAttributes<HTMLDivElement> & {
  value: number;
  /** `accent` (default) is the calm blue; `warn` and `critical` are for values that need a look. */
  tone?: 'accent' | 'quiet' | 'warn' | 'critical';
};

const toneClass: Record<NonNullable<ProgressProps['tone']>, string> = {
  accent: 'bg-primary',
  quiet: 'bg-faint',
  warn: 'bg-warning',
  critical: 'bg-destructive'
};

/** A hairline meter. */
const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(({ className, value, tone = 'accent', ...props }, ref) => (
  <div ref={ref} className={cn('h-[3px] overflow-hidden rounded-full bg-track', className)} {...props}>
    <div
      className={cn('h-full rounded-full transition-[width] duration-500 ease-out', toneClass[tone])}
      style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
    />
  </div>
));
Progress.displayName = 'Progress';

export { Progress };
