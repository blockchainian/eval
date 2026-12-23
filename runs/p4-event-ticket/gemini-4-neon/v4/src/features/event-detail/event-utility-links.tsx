import { ContactHostDialog } from '@/features/event-detail/contact-host-dialog';
import { ReportEventDialog } from '@/features/event-detail/report-event-dialog';

interface EventUtilityLinksProps {
  eventSlug: string;
}

export function EventUtilityLinks({ eventSlug }: EventUtilityLinksProps) {
  return (
    <div className="flex flex-col items-start gap-2 border-t border-[var(--border-subtle)] pt-4 md:gap-1">
      <ContactHostDialog eventSlug={eventSlug} />
      <ReportEventDialog eventSlug={eventSlug} />
    </div>
  );
}
