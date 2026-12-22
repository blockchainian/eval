import type { ReactNode } from 'react';


interface SectionHeadingProps {
  id: string;
  children: ReactNode;
}

export function SectionHeading({ id, children }: SectionHeadingProps) {
  return (
    <h2
      id={id}
      className="border-b border-subtle pb-2 text-sm/[21px] font-medium text-secondary"
    >
      {children}
    </h2>
  );
}
