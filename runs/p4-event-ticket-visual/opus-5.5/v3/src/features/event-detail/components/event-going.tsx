import Image from 'next/image';
import { SectionHeading } from '@/features/event-detail/components/section-heading';
import type { EventGoingSummary } from '@/types/event';

export function EventGoing({ going }: { going: EventGoingSummary }) {
  return (
    <section aria-labelledby="going-heading">
      <SectionHeading id="going-heading">{going.totalCount} Going</SectionHeading>
      <ul aria-label="Featured attendees" className="mt-4 flex">
        {going.featured.map((person) => (
          <li key={person.id} className="-ml-2.5 first:ml-0">
            <Image
              src={person.avatarUrl}
              alt={person.name}
              width={24}
              height={24}
              className="size-6 rounded-full ring-2 ring-canvas"
            />
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-ink-secondary">{going.summaryText}</p>
    </section>
  );
}
