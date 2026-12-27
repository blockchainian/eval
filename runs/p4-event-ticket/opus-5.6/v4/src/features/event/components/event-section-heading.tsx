import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

interface EventSectionHeadingProps {
  className?: string;
  children: ReactNode;
}

export function EventSectionHeading({ className, children }: EventSectionHeadingProps) {
  return (
    <h2
      className={cn(
        'border-b border-subtle pb-[9px] text-sm font-medium text-secondary',
        className,
      )}
    >
      {children}
    </h2>
  );
}
