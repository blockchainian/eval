import Image from 'next/image';
import { EventSectionHeading } from '@/features/event/components/event-section-heading';
import type { EventGoingSummary } from '@/types/event';

interface EventGoingProps {
  going: EventGoingSummary;
}

export function EventGoing({ going }: EventGoingProps) {
  return (
    <section className="mt-[19px]">
      <EventSectionHeading>{going.totalCount} Going</EventSectionHeading>

      <ul className="mt-[15px] flex">
        {going.featured.map((attendee) => (
          <li key={attendee.id} className="-ml-[9.6px] shrink-0 first:ml-0">
            <Image
              src={attendee.avatarUrl}
              alt={attendee.name}
              width={24}
              height={24}
              className="size-6 rounded-full object-cover ring-2 ring-canvas"
            />
          </li>
        ))}
      </ul>

      <p className="mt-[9px] text-sm text-secondary">{going.summaryText}</p>
    </section>
  );
}
