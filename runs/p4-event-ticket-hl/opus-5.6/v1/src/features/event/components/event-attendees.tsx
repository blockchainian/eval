import Image from 'next/image';
import { SectionHeading } from '@/features/event/components/section-heading';
import type { EventGoingSummary } from '@/types/event';

interface EventAttendeesProps {
  going: EventGoingSummary;
}

export function EventAttendees({ going }: EventAttendeesProps) {
  return (
    <section aria-labelledby="event-attendees-heading">
      <SectionHeading id="event-attendees-heading">{going.totalCount} Going</SectionHeading>

      <ul aria-label="Featured attendees" className="mt-[15px] flex">
        {going.featured.map((attendee) => (
          <li key={attendee.id} className="-ml-3.5 rounded-full border-2 border-canvas first:-ml-0.5">
            <Image
              src={attendee.avatarUrl}
              alt={attendee.name}
              width={24}
              height={24}
              className="size-6 rounded-full"
            />
          </li>
        ))}
      </ul>

      <p className="mt-1.5 text-sm/[21px] text-secondary">{going.summaryText}</p>
    </section>
  );
}
