import { Button as BaseButton } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/utils/cn';

export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium outline-none select-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-neutral-900 text-white hover:bg-neutral-800',
        secondary:
          'bg-neutral-200/75 text-neutral-800 hover:bg-neutral-200 active:bg-neutral-300/80',
        outline:
          'border border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50',
        ghost: 'text-neutral-600 hover:bg-neutral-200/60 hover:text-neutral-900',
        destructive: 'bg-red-600 text-white hover:bg-red-700',
      },
      size: {
        default: 'h-11 px-3.5 py-2 md:h-9',
        sm: 'h-11 rounded-md px-3 text-xs md:h-8',
        lg: 'h-11 rounded-xl px-5 text-sm',
        icon: 'size-11 rounded-lg md:size-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export type ButtonProps = ComponentProps<typeof BaseButton> &
  VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <BaseButton
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
