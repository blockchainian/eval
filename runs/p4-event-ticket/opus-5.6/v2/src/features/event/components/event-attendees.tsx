import Image from 'next/image';
import { EventSection } from '@/features/event/components/event-section';
import type { EventGoingSummary } from '@/types/event';

export function EventAttendees({ going }: { going: EventGoingSummary }) {
  return (
    <EventSection heading={`${going.totalCount} Going`}>
      <ul className="flex">
        {going.featured.map((attendee) => (
          <li key={attendee.id} className="-ml-2.5 first:ml-0">
            <Image
              src={attendee.avatarUrl}
              alt={attendee.name}
              width={24}
              height={24}
              className="rounded-full ring-2 ring-canvas"
            />
          </li>
        ))}
      </ul>

      <p className="mt-2 text-sm leading-[21px] text-secondary">{going.summaryText}</p>
    </EventSection>
  );
}
