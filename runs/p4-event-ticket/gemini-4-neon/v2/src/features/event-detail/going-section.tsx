import Image from 'next/image';
import type { EventGoingSummary } from '@/types/event';

interface GoingSectionProps {
  going: EventGoingSummary;
}

export function GoingSection({ going }: GoingSectionProps) {
  return (
    <section
      aria-labelledby="going-heading"
      className="flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-4"
    >
      <h2
        id="going-heading"
        className="text-xs font-semibold tracking-tight text-[var(--text-secondary)] tabular-nums"
      >
        {going.totalCount} Going
      </h2>

      <div className="flex items-center -space-x-2">
        {going.featured.map((attendee) => (
          <div
            key={attendee.id}
            className="relative size-8 overflow-hidden rounded-full ring-2 ring-[var(--surface-canvas)]"
          >
            <Image
              src={attendee.avatarUrl}
              alt={attendee.name}
              width={32}
              height={32}
              className="size-8 object-cover"
            />
          </div>
        ))}
      </div>

      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
        {going.summaryText}
      </p>
    </section>
  );
}
