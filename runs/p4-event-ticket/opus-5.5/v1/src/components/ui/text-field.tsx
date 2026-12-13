import type { ComponentProps } from 'react';
import { cn } from '@/utils/cn';

const controlClassName =
  'w-full rounded-lg border border-hairline bg-elevated px-3 text-base text-ink placeholder:text-ink-tertiary transition-[border-color,box-shadow] outline-none focus-visible:border-ink/30 focus-visible:ring-2 focus-visible:ring-ink/10 aria-[invalid=true]:border-destructive/60 aria-[invalid=true]:ring-destructive/10 md:text-sm';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(controlClassName, 'h-11 md:h-10', className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(controlClassName, 'min-h-28 resize-none py-2.5 leading-relaxed', className)}
      {...props}
    />
  );
}
