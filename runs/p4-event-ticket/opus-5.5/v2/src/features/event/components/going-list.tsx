import Image from 'next/image';
import type { EventGoingSummary } from '@/types/event';

export function GoingList({ going }: { going: EventGoingSummary }) {
  return (
    <section aria-labelledby="going-heading" className="border-t border-hairline pt-4">
      <h2 id="going-heading" className="mb-3 text-sm font-semibold text-ink-secondary tabular-nums">
        {going.totalCount} Going
      </h2>
      <ul className="flex items-center">
        {going.featured.slice(0, 6).map((person, index) => (
          <li key={person.id} className={index === 0 ? undefined : '-ml-2'}>
            <Image
              src={person.avatarUrl}
              alt={person.name}
              width={32}
              height={32}
              className="size-8 rounded-full object-cover ring-2 ring-canvas"
            />
          </li>
        ))}
      </ul>
      <p className="mt-2.5 text-sm text-ink-secondary tabular-nums">{going.summaryText}</p>
    </section>
  );
}
