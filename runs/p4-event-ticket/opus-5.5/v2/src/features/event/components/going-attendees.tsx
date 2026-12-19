import Image from 'next/image';
import { SectionHeading } from '@/components/section-heading';
import type { EventGoingSummary } from '@/types/event';

const FEATURED_LIMIT = 6;

export function GoingAttendees({ totalCount, featured, summaryText }: EventGoingSummary) {
  return (
    <section aria-labelledby="going-heading" className="flex flex-col gap-3">
      <SectionHeading id="going-heading">
        <span className="tabular-nums">{totalCount}</span> Going
      </SectionHeading>
      <ul className="flex items-center pl-1.5" aria-label="Featured attendees">
        {featured.slice(0, FEATURED_LIMIT).map((attendee) => (
          <li key={attendee.id} className="-ml-1.5">
            <Image
              src={attendee.avatarUrl}
              alt={attendee.name}
              width={28}
              height={28}
              className="size-7 rounded-full object-cover ring-2 ring-canvas"
            />
          </li>
        ))}
      </ul>
      <p className="text-sm text-fg-secondary tabular-nums">{summaryText}</p>
    </section>
  );
}
