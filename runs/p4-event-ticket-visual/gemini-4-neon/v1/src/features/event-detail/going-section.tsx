import Image from 'next/image';
import type { EventGoingSummary } from '@/types/event';

interface GoingSectionProps {
  going: EventGoingSummary;
}

export function GoingSection({ going }: GoingSectionProps) {
  return (
    <section aria-labelledby="going-heading" className="mt-6">
      <h2
        id="going-heading"
        className="border-b border-[var(--border-subtle)] pb-2 text-[13px] font-medium text-[var(--text-secondary)] tabular-nums"
      >
        {going.totalCount} Going
      </h2>

      <div className="mt-3 flex items-center -space-x-2">
        {going.featured.map((attendee) => (
          <div
            key={attendee.id}
            className="relative size-7 shrink-0 overflow-hidden rounded-full ring-2 ring-[var(--surface-canvas)]"
          >
            <Image
              src={attendee.avatarUrl}
              alt={attendee.name}
              width={28}
              height={28}
              className="size-full object-cover"
            />
          </div>
        ))}
      </div>

      <p className="mt-2.5 text-[13px] leading-snug text-[var(--text-secondary)]">
        {going.summaryText}
      </p>
    </section>
  );
}
