import type { ReactNode } from 'react';

interface SectionHeadingProps {
  id?: string;
  children: ReactNode;
}

export function SectionHeading({ id, children }: SectionHeadingProps) {
  return (
    <h2
      id={id}
      className="border-b border-[var(--border-subtle)] pb-2 text-sm font-medium text-[var(--text-secondary)]"
    >
      {children}
    </h2>
  );
}
