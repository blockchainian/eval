import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/utils/cn';

const textControlClassName =
  'w-full rounded-lg border border-neutral-500 bg-white px-3 text-base text-ink transition-colors placeholder:text-ink-muted hover:border-neutral-700 focus-ring aria-invalid:border-red-700 md:text-sm';

export function TextInput({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(textControlClassName, 'h-11', className)} {...props} />;
}

export function TextArea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(textControlClassName, 'min-h-28 resize-y py-2.5', className)}
      {...props}
    />
  );
}

export function ErrorMessage({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="text-sm text-red-700">
      {children}
    </p>
  );
}
