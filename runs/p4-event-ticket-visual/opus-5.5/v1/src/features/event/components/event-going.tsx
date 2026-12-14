import Image from 'next/image';
import { SectionHeading } from '@/components/section-heading';
import type { EventGoingSummary } from '@/types/event';

interface EventGoingProps {
  going: EventGoingSummary;
}

export function EventGoing({ going }: EventGoingProps) {
  return (
    <section aria-labelledby="going-heading">
      <SectionHeading id="going-heading">{going.totalCount} Going</SectionHeading>
      <ul className="mt-4 flex" aria-label="Featured guests">
        {going.featured.map((person) => (
          <li key={person.id} className="-ml-[9px] first:ml-0">
            <Image
              src={person.avatarUrl}
              alt={person.name}
              title={person.name}
              width={24}
              height={24}
              className="size-6 rounded-full object-cover ring-[1.5px] ring-canvas"
            />
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[13.5px] text-ink-secondary">{going.summaryText}</p>
    </section>
  );
}
