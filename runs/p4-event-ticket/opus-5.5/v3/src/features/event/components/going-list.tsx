import Image from 'next/image';
import type { EventGoingSummary } from '@/types/event';
import { cn } from '@/utils/cn';

type GoingListProps = {
  going: EventGoingSummary;
  className?: string;
};

export function GoingList({ going, className }: GoingListProps) {
  return (
    <section aria-labelledby="going-heading" className={cn('border-t border-hairline pt-4', className)}>
      <h2 id="going-heading" className="text-sm font-semibold text-ink tabular-nums">
        {going.totalCount} Going
      </h2>
      <ul aria-label="Featured attendees" className="mt-3 flex -space-x-2">
        {going.featured.map((attendee) => (
          <li key={attendee.id}>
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
      <p className="mt-2 text-sm text-ink-secondary tabular-nums">{going.summaryText}</p>
    </section>
  );
}
