import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-[1ch] whitespace-nowrap px-[1.5ch] text-sm font-medium disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        // Inverse video for the main action; everything else inverts on hover.
        default: 'bg-primary font-bold text-primary-foreground hover:bg-foreground hover:text-background',
        destructive: 'bg-destructive font-bold text-destructive-foreground hover:bg-foreground hover:text-background',
        outline: 'border border-frame bg-card hover:bg-foreground hover:text-background',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-foreground hover:text-background',
        ghost: 'text-muted-foreground hover:bg-foreground hover:text-background',
        link: 'h-auto px-0 underline underline-offset-4 hover:text-primary'
      },
      size: {
        default: 'h-8 px-[1.5ch]',
        sm: 'h-7 px-[1ch] text-xs',
        lg: 'h-10 px-[2ch]',
        icon: 'h-8 w-8 px-0'
      }
    },
    defaultVariants: {
      variant: 'default',
      size: 'default'
    }
  }
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  };

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';

    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  }
);

Button.displayName = 'Button';

export { Button, buttonVariants };
