import * as React from 'react';

import { cn } from '@/lib/utils';

/** A terminal pane: square frame with a title bar. */
const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => <section ref={ref} className={cn('pane text-sm', className)} {...props} />
);
Card.displayName = 'Card';

/** The title bar: the title (with its rule) on the left, the description on the right. */
const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex items-center gap-2 border-b border-frame px-3 py-1.5', className)} {...props} />
  )
);
CardHeader.displayName = 'CardHeader';

type CardTitleProps = React.HTMLAttributes<HTMLHeadingElement> & {
  /** Shown as a shell prompt (`$ command`) instead of the title, which stays as the accessible name. */
  command?: string;
  /** The prompt character, `$` by default. */
  prompt?: string;
};

const CardTitle = React.forwardRef<HTMLHeadingElement, CardTitleProps>(
  ({ className, command, prompt = '$', children, ...props }, ref) => (
    <h2 ref={ref} className={cn('flex flex-auto items-center gap-2 text-sm font-bold', className)} {...props}>
      {command ? (
        <>
          <span className="sr-only">{children}</span>
          <span className="shrink-0 whitespace-nowrap" aria-hidden="true">
            <span className="text-primary">{prompt}</span> {command}
          </span>
        </>
      ) : (
        <span className="truncate">{children}</span>
      )}
      <span className="pane-rule" aria-hidden="true" />
    </h2>
  )
);
CardTitle.displayName = 'CardTitle';

const CardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ className, ...props }, ref) => (
    <p ref={ref} className={cn('min-w-0 truncate text-xs text-muted-foreground', className)} {...props} />
  )
);
CardDescription.displayName = 'CardDescription';

const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => <div ref={ref} className={cn('p-3 sm:p-4', className)} {...props} />
);
CardContent.displayName = 'CardContent';

const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex items-center border-t px-3 py-1.5 text-xs text-muted-foreground', className)} {...props} />
  )
);
CardFooter.displayName = 'CardFooter';

export { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle };
