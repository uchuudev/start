import * as React from 'react';

import { cn } from '@/lib/utils';

type ProgressProps = React.HTMLAttributes<HTMLDivElement> & {
  value: number;
};

/** A meter drawn as character cells between brackets. The text colour is the fill colour. */
const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(({ className, value, ...props }, ref) => {
  const clamped = Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));

  return (
    <div
      ref={ref}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      className={cn('bar', className)}
      {...props}
    >
      <span className="text-muted-foreground" aria-hidden="true">
        [
      </span>
      <span className="bar-track">
        <span className="bar-cells">
          <span className="bar-fill" style={{ '--bar-value': `${clamped}%` } as React.CSSProperties} />
        </span>
        <span className="text-muted-foreground" aria-hidden="true">
          ]
        </span>
      </span>
    </div>
  );
});
Progress.displayName = 'Progress';

export { Progress };
