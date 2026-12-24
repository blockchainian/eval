import Image from 'next/image';
import { SectionHeading } from '@/components/ui/section-heading';
import type { EventGoingSummary } from '@/types/event';

export function EventGoing({ going }: { going: EventGoingSummary }) {
  return (
    <section className="mt-[26px]">
      <SectionHeading>{going.totalCount} Going</SectionHeading>

      <ul className="mt-4 flex">
        {going.featured.map((attendee) => (
          <li
            key={attendee.id}
            className="relative -ml-[9.5px] size-6 rounded-full ring-2 ring-[var(--surface-canvas)] first:ml-0"
          >
            <Image
              src={attendee.avatarUrl}
              alt={attendee.name}
              width={24}
              height={24}
              className="rounded-full"
            />
          </li>
        ))}
      </ul>

      <p className="mt-2 text-sm leading-[21px] text-[var(--text-secondary)]">
        {going.summaryText}
      </p>
    </section>
  );
}
