import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const badgeVariants = cva('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold leading-5', {
  variants: {
    variant: {
      default: 'bg-sky-soft text-sky-ink',
      secondary: 'bg-lavender-soft text-lavender-ink',
      destructive: 'bg-rose-soft text-rose-ink',
      outline: 'bg-muted text-muted-foreground',
      ok: 'bg-mint-soft text-mint-ink',
      warn: 'bg-peach-soft text-peach-ink'
    }
  },
  defaultVariants: {
    variant: 'default'
  }
});

export type BadgeProps = React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof badgeVariants>;

const Badge = ({ className, variant, ...props }: BadgeProps): React.JSX.Element => (
  <div className={cn(badgeVariants({ variant }), className)} {...props} />
);

export { Badge, badgeVariants };
