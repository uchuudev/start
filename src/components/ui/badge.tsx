import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'readout inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm border px-1.5 text-[11px] font-medium uppercase leading-[1.125rem] tracking-wide',
  {
    variants: {
      variant: {
        default: 'border-primary/30 bg-primary/10 text-primary',
        secondary: 'border-transparent bg-secondary text-secondary-foreground',
        destructive: 'border-down/30 bg-down/10 text-down',
        outline: 'text-idle',
        ok: 'border-ok/30 bg-ok/10 text-ok',
        warn: 'border-warn/35 bg-warn/10 text-warn'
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
