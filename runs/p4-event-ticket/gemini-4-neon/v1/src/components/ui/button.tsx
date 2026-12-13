import { Button as BaseButton } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/utils/cn';

export const buttonVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors duration-150 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-[#131517] text-white hover:bg-[#262a2e] active:bg-[#0c0e10]',
        secondary:
          'bg-[#eeedf1] text-[#131517] hover:bg-[#e4e3e8] active:bg-[#dad8df]',
        outline:
          'border border-[rgba(19,21,23,0.12)] bg-white text-[#131517] hover:bg-[#f8f8fa] active:bg-[#eeedf1]',
        ghost:
          'text-[#5c6168] hover:bg-[rgba(19,21,23,0.06)] hover:text-[#131517] active:bg-[rgba(19,21,23,0.1)]',
        destructive: 'bg-[#d92d20] text-white hover:bg-[#b42318] active:bg-[#912018]',
      },
      size: {
        default: 'min-h-11 px-3.5 py-2 md:min-h-9 md:h-9',
        sm: 'min-h-11 rounded-lg px-3 text-xs md:min-h-8 md:h-8',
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
