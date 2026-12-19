import type { ReactNode } from 'react';

export function SectionHeading({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2
      id={id}
      className="border-b border-line pb-2 text-sm font-medium text-ink-secondary"
    >
      {children}
    </h2>
  );
}
