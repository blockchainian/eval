import type { ReactNode } from 'react';

export function SectionHeading({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2
      id={id}
      className="border-b border-hairline pb-2 text-[15px] font-medium text-ink-secondary"
    >
      {children}
    </h2>
  );
}
