import * as React from 'react';

import { cn } from '@/lib/utils';

type ProgressProps = React.HTMLAttributes<HTMLDivElement> & {
  /** 0 to 100. */
  value: number;
};

/**
 * A segmented meter. The fill takes the current text colour, so the caller sets its tone with a
 * text colour utility (`text-primary`, `text-warn`, …). Decorative: the value is always printed
 * next to it, so it is hidden from assistive technology.
 */
const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(({ className, value, ...props }, ref) => (
  <div ref={ref} className={cn('meter text-primary', className)} aria-hidden="true" {...props}>
    <div style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
  </div>
));
Progress.displayName = 'Progress';

export { Progress };
