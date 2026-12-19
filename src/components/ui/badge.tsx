import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

/** A status tag in brackets, like a boot log: `[ OK ]`, `[WARN]`, `[FAIL]`. */
const badgeVariants = cva('inline-flex shrink-0 items-center whitespace-pre text-xs font-bold uppercase leading-5', {
  variants: {
    variant: {
      default: 'text-primary',
      secondary: 'text-muted-foreground',
      // Failures are inverse video, so they stand out without relying on colour alone.
      destructive: 'bg-fail px-[0.5ch] text-background',
      outline: 'text-muted-foreground',
      ok: 'text-ok',
      warn: 'text-warn'
    }
  },
  defaultVariants: {
    variant: 'default'
  }
});

export type BadgeProps = React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof badgeVariants>;

const Badge = ({ className, variant, children, ...props }: BadgeProps): React.JSX.Element => (
  <div className={cn(badgeVariants({ variant }), className)} {...props}>
    <span aria-hidden="true">[</span>
    {children}
    <span aria-hidden="true">]</span>
  </div>
);

export { Badge, badgeVariants };
