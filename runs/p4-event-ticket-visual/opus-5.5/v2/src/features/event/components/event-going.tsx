import Image from 'next/image';
import { SectionHeading } from '@/features/event/components/section-heading';
import type { EventGoingSummary } from '@/types/event';

export function EventGoing({ going }: { going: EventGoingSummary }) {
  return (
    <section aria-labelledby="going-heading" className="flex flex-col">
      <SectionHeading id="going-heading">{going.totalCount} Going</SectionHeading>
      <ul aria-label="Featured attendees" className="mt-3 flex items-center">
        {going.featured.map((person, index) => (
          <li key={person.id} className={index === 0 ? '' : '-ml-2.5'}>
            <Image
              src={person.avatarUrl}
              alt={person.name}
              title={person.name}
              width={24}
              height={24}
              className="size-6 rounded-full object-cover ring-2 ring-canvas"
            />
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[13.5px] leading-[21px] text-ink-secondary">{going.summaryText}</p>
    </section>
  );
}
