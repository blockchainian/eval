import type { ReactNode } from 'react';

interface SectionProps {
  id: string;
  heading: string;
  children: ReactNode;
}

export function Section({ id, heading, children }: SectionProps) {
  const headingId = `${id}-heading`;

  return (
    <section aria-labelledby={headingId} className="border-t border-subtle pt-4">
      <h2 id={headingId} className="mb-3 text-sm font-semibold text-secondary tabular-nums">
        {heading}
      </h2>

      {children}
    </section>
  );
}
