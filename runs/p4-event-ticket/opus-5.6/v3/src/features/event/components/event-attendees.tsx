import Image from 'next/image';
import { EventSectionHeading } from '@/features/event/components/event-section-heading';
import type { EventGoingSummary } from '@/types/event';

export function EventAttendees({ going }: { going: EventGoingSummary }) {
  return (
    <section>
      <EventSectionHeading>{going.totalCount} Going</EventSectionHeading>

      <ul className="mt-[15px] flex">
        {going.featured.map((attendee) => (
          <li key={attendee.id} className="-ml-[9.6px] first:ml-0">
            <Image
              src={attendee.avatarUrl}
              alt={attendee.name}
              width={24}
              height={24}
              className="size-6 rounded-full object-cover ring-2 ring-white"
            />
          </li>
        ))}
      </ul>

      <p className="mt-2.5 text-sm/5 tracking-[-0.015em] text-secondary">{going.summaryText}</p>
    </section>
  );
}
