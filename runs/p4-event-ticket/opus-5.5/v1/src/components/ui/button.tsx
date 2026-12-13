import { Button as BaseButton } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/utils/cn';

export const buttonVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors duration-150 outline-none select-none focus-visible:ring-2 focus-visible:ring-ink/30 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-50 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-ink text-white hover:bg-ink/85 active:bg-ink/75',
        secondary:
          'bg-control text-ink hover:bg-control-hover active:bg-control-active',
        outline:
          'border border-hairline bg-elevated text-ink hover:bg-card active:bg-control',
        ghost: 'text-ink-secondary hover:bg-ink/5 hover:text-ink active:bg-ink/10',
        destructive: 'bg-destructive text-white hover:bg-destructive/90 active:bg-destructive/80',
      },
      size: {
        default: 'h-11 px-4 md:h-9 md:px-3.5',
        sm: 'h-11 px-3 text-[13px] md:h-8 md:rounded-md',
        lg: 'h-11 rounded-xl px-5',
        icon: 'size-11 md:size-9',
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
