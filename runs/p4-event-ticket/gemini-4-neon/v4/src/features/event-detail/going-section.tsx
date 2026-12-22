import Image from 'next/image';
import type { EventGoingSummary } from '@/types/event';

interface GoingSectionProps {
  going: EventGoingSummary;
}

export function GoingSection({ going }: GoingSectionProps) {
  return (
    <section
      aria-labelledby="going-heading"
      className="border-t border-[var(--border-subtle)] pt-4"
    >
      <h2
        id="going-heading"
        className="text-[13px] font-medium tabular-nums text-[var(--text-secondary)]"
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
              sizes="28px"
              className="size-full object-cover"
            />
          </div>
        ))}
      </div>

      <p className="mt-2.5 text-[13px] leading-snug text-[var(--text-secondary)] tabular-nums">
        {going.summaryText}
      </p>
    </section>
  );
}
