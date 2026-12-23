import Image from 'next/image';
import { SectionHeading } from '@/components/ui/section-heading';
import type { EventGoingSummary } from '@/types/event';

export function GoingSummary({ going }: { going: EventGoingSummary }) {
  return (
    <section className="mt-[26px]">
      <SectionHeading>{going.totalCount} Going</SectionHeading>

      <div className="mt-4 flex pl-2.5">
        {going.featured.map((attendee) => (
          <Image
            key={attendee.id}
            src={attendee.avatarUrl}
            alt=""
            width={24}
            height={24}
            className="-ml-2.5 size-6 rounded-full ring-2 ring-canvas"
          />
        ))}
      </div>
      <p className="mt-2 text-sm leading-[21px] text-secondary">{going.summaryText}</p>
    </section>
  );
}
