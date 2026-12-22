import type { ReactNode } from 'react';

export function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <h2 className="border-b border-subtle pb-[9px] text-sm leading-5 font-medium text-secondary">
      {children}
    </h2>
  );
}
