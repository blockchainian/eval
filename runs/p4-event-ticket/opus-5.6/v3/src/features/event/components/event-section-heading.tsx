import type { ReactNode } from 'react';

export function EventSectionHeading({ children }: { children: ReactNode }) {
  return (
    <h2 className="border-b border-subtle pb-[9px] text-sm/5 font-medium tracking-[-0.01em] text-secondary">
      {children}
    </h2>
  );
}
