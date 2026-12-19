import Image from 'next/image';
import type { EventGoingSummary } from '@/types/event';

export function GoingSection({ going }: { going: EventGoingSummary }) {
  return (
    <section aria-labelledby="going-heading" className="border-t border-line pt-4">
      <h2 id="going-heading" className="text-sm font-semibold text-ink tabular-nums">
        {going.totalCount} Going
      </h2>
      <ul className="mt-3 flex items-center -space-x-1.5">
        {going.featured.map((attendee) => (
          <li key={attendee.id} className="shrink-0">
            <Image
              src={attendee.avatarUrl}
              alt={attendee.name}
              width={28}
              height={28}
              className="size-7 rounded-full ring-2 ring-canvas"
            />
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-ink-secondary tabular-nums">{going.summaryText}</p>
    </section>
  );
}
