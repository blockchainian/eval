import Image from 'next/image';
import type { EventGoingSummary } from '@/types/event';

interface GoingSummaryProps {
  going: EventGoingSummary;
}

export function GoingSummary({ going }: GoingSummaryProps) {
  return (
    <section
      className="border-t border-[var(--border-subtle)] pt-5"
      aria-labelledby="going-summary-heading"
    >
      <h2
        id="going-summary-heading"
        className="text-xs font-medium text-[var(--text-secondary)] tabular-nums"
      >
        {going.totalCount} Going
      </h2>

      <div className="mt-3 flex items-center -space-x-2">
        {going.featured.map((attendee) => (
          <Image
            key={attendee.id}
            src={attendee.avatarUrl}
            alt={attendee.name}
            width={28}
            height={28}
            className="size-7 rounded-full object-cover ring-2 ring-[var(--surface-canvas)]"
          />
        ))}
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
        {going.summaryText}
      </p>
    </section>
  );
}
