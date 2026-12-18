import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

/** A status word with a dot in front. No pill: the colour of the dot and the word carry the state. */
const badgeVariants = cva(
  'numeric inline-flex items-center gap-1.5 whitespace-nowrap text-[0.8125rem] leading-5 before:h-1.5 before:w-1.5 before:shrink-0 before:rounded-full before:bg-current before:content-[""]',
  {
    variants: {
      variant: {
        default: 'text-primary',
        secondary: 'text-muted-foreground before:hidden',
        destructive: 'font-medium text-destructive',
        outline: 'text-muted-foreground before:bg-transparent before:ring-1 before:ring-inset before:ring-current',
        ok: 'text-muted-foreground before:bg-faint',
        warn: 'font-medium text-warning'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
);

export type BadgeProps = React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof badgeVariants>;

const Badge = ({ className, variant, ...props }: BadgeProps): React.JSX.Element => (
  <div className={cn(badgeVariants({ variant }), className)} {...props} />
);

export { Badge, badgeVariants };
