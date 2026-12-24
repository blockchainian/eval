import Image from 'next/image';
import type { EventDetail } from '@/types/event';

export function GoingGuests({ event }: { event: EventDetail }) {
  const { totalCount, featured, summaryText } = event.going;

  return (
    <section className="border-t border-[var(--border-subtle)] pt-5">
      <h2 className="text-sm font-semibold text-[var(--text-secondary)] tabular-nums">
        {totalCount} Going
      </h2>

      <ul className="mt-3 flex -space-x-2">
        {featured.map((attendee) => (
          <li key={attendee.id} className="flex rounded-full ring-2 ring-[var(--surface-canvas)]">
            <Image
              src={attendee.avatarUrl}
              alt={attendee.name}
              width={32}
              height={32}
              className="rounded-full"
            />
          </li>
        ))}
      </ul>

      <p className="mt-2 text-sm tabular-nums">{summaryText}</p>
    </section>
  );
}
