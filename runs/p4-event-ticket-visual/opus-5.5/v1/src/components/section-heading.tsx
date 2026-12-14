import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

interface SectionHeadingProps {
  id?: string;
  className?: string;
  children: ReactNode;
}

export function SectionHeading({ id, className, children }: SectionHeadingProps) {
  return (
    <h2
      id={id}
      className={cn(
        'border-b border-hairline pb-2 text-[13.5px] font-medium text-ink-secondary',
        className,
      )}
    >
      {children}
    </h2>
  );
}
