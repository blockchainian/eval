import { AttendeeDialog } from '@/features/event-detail/components/attendee-dialog';
import type { EventGoingSummary } from '@/types/event';

export function GoingSection({ going }: { going: EventGoingSummary }) {
  return (
    <section aria-labelledby="going-heading" className="border-t border-hairline pt-4">
      <h2 id="going-heading" aria-live="polite" className="text-sm font-medium text-ink-secondary tabular-nums">
        {going.totalCount} Going
      </h2>
      <div className="mt-2">
        <AttendeeDialog
          totalCount={going.totalCount}
          featured={going.featured}
          summaryText={going.summaryText}
        />
      </div>
    </section>
  );
}
