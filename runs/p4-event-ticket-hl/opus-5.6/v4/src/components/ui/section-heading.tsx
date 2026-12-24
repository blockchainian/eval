import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export function SectionHeading({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <h2
      className={cn(
        'border-b border-[var(--border-subtle)] pb-2 text-sm leading-[21px] font-medium text-[var(--text-secondary)]',
        className,
      )}
    >
      {children}
    </h2>
  );
}
