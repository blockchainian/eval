import type { ReactNode } from 'react';

interface EventSectionProps {
  heading: string;
  children: ReactNode;
}

export function EventSection({ heading, children }: EventSectionProps) {
  return (
    <section className="mt-[26px]">
      <h2 className="border-b border-subtle pb-2 text-sm leading-[21px] font-medium text-secondary">
        {heading}
      </h2>

      <div className="mt-4">{children}</div>
    </section>
  );
}
