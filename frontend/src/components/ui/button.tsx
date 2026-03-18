import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-1 disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          'bg-primary-500 text-white shadow-sm hover:bg-primary-600 disabled:bg-primary-300 disabled:text-white',
        destructive:
          'bg-error-500 text-white shadow-sm hover:bg-error-600 disabled:bg-error-300 disabled:text-white',
        outline:
          'border border-border bg-surface shadow-sm hover:bg-surface-alt text-text-primary disabled:opacity-50 disabled:cursor-not-allowed',
        secondary:
          'bg-surface-alt text-text-primary shadow-sm hover:bg-surface-hover disabled:opacity-50 disabled:cursor-not-allowed',
        ghost:
          'hover:bg-surface-alt text-text-secondary hover:text-text-primary disabled:opacity-50 disabled:cursor-not-allowed',
        link: 'text-primary-500 underline-offset-4 hover:underline disabled:opacity-50 disabled:cursor-not-allowed',
        success:
          'bg-success-500 text-white shadow-sm hover:bg-success-600 disabled:bg-success-300 disabled:text-white',
        warning:
          'bg-warning-500 text-white shadow-sm hover:bg-warning-700 disabled:bg-warning-300 disabled:text-white',
      },
      size: {
        default: 'h-9 px-4 py-2 has-[>svg]:px-3',
        sm: 'h-8 rounded-lg gap-1.5 px-3 text-xs has-[>svg]:px-2.5',
        lg: 'h-10 rounded-lg px-6 has-[>svg]:px-4',
        icon: 'size-9 rounded-lg',
        'icon-sm': 'size-8 rounded-lg',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : 'button';

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
