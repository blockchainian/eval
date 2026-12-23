import Image from 'next/image';
import { Section } from '@/components/ui/section';
import type { EventGoingSummary } from '@/types/event';

export function GoingSection({ going }: { going: EventGoingSummary }) {
  return (
    <Section id="going" heading={`${going.totalCount} Going`}>
      <ul className="flex -space-x-2">
        {going.featured.map((attendee) => (
          <li key={attendee.id} className="rounded-full ring-2 ring-canvas">
            <Image
              src={attendee.avatarUrl}
              alt={attendee.name}
              width={32}
              height={32}
              className="size-8 rounded-full object-cover"
            />
          </li>
        ))}
      </ul>

      <p className="mt-2.5 text-sm text-secondary tabular-nums">{going.summaryText}</p>
    </Section>
  );
}
