import Image from 'next/image';
import type { EventGoingSummary } from '@/types/event';

export function GoingSummary({ going }: { going: EventGoingSummary }) {
  return (
    <section aria-labelledby="going-heading" className="border-t border-hairline pt-4">
      <h2 id="going-heading" className="text-sm font-medium text-ink-secondary tabular-nums">
        {going.totalCount} Going
      </h2>

      <ul className="mt-3 flex -space-x-2">
        {going.featured.map((attendee) => (
          <li key={attendee.id} className="rounded-full ring-2 ring-canvas">
            <Image
              src={attendee.avatarUrl}
              alt={attendee.name}
              title={attendee.name}
              width={32}
              height={32}
              className="size-8 rounded-full"
            />
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-ink-secondary tabular-nums">{going.summaryText}</p>
    </section>
  );
}
