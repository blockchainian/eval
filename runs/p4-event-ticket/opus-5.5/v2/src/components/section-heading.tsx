import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

/** Small section label sitting under a hairline divider. */
export function SectionHeading({
  id,
  children,
  className,
}: {
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <h2
      id={id}
      className={cn(
        'border-b border-line pb-2 text-sm font-medium text-fg-secondary',
        className,
      )}
    >
      {children}
    </h2>
  );
}
