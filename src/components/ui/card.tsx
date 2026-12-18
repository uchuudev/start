import * as React from 'react';

import { cn } from '@/lib/utils';

/** A deck tile: hairline border, header strip, body. Fills its tile so rows of the deck line up. */
const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <section
      ref={ref}
      className={cn(
        'flex h-full w-full min-w-0 flex-col rounded-lg border bg-card text-card-foreground shadow-[var(--panel-shadow)]',
        className
      )}
      {...props}
    />
  )
);
Card.displayName = 'Card';

/** The header strip: title on the left, a one-line readout (`CardDescription`) on the right. */
const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('flex h-8 shrink-0 items-center justify-between gap-3 border-b px-3', className)}
      {...props}
    />
  )
);
CardHeader.displayName = 'CardHeader';

const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, children, ...props }, ref) => (
    <h2 ref={ref} className={cn('label flex shrink-0 items-center gap-2 font-semibold text-foreground', className)} {...props}>
      <span className="h-3 w-0.5 rounded-full bg-primary" aria-hidden="true" />
      {children}
    </h2>
  )
);
CardTitle.displayName = 'CardTitle';

const CardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ className, ...props }, ref) => (
    <p ref={ref} className={cn('readout min-w-0 truncate text-[11px] text-muted-foreground', className)} {...props} />
  )
);
CardDescription.displayName = 'CardDescription';

const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => <div ref={ref} className={cn('flex-1 p-3', className)} {...props} />
);
CardContent.displayName = 'CardContent';

const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex items-center border-t px-3 py-2', className)} {...props} />
  )
);
CardFooter.displayName = 'CardFooter';

export { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle };
