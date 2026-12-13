import { GoingAttendeesDialog } from '@/features/event-detail/components/going-attendees-dialog';
import type { EventGoingSummary } from '@/types/event';

interface GoingSectionProps {
  going: EventGoingSummary;
}

export function GoingSection({ going }: GoingSectionProps) {
  return (
    <section
      aria-labelledby="going-heading"
      className="border-t border-[rgba(19,21,23,0.08)] pt-4"
    >
      <h2
        id="going-heading"
        className="text-[13px] font-medium text-[#5c6168] tabular-nums"
      >
        {going.totalCount} Going
      </h2>

      <div className="mt-3">
        <GoingAttendeesDialog going={going} />
      </div>
    </section>
  );
}
