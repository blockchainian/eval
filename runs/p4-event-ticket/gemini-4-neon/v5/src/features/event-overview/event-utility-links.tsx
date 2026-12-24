import { ContactHostDialog } from '@/features/event-overview/contact-host-dialog';
import { ReportEventDialog } from '@/features/event-overview/report-event-dialog';

interface EventUtilityLinksProps {
  slug: string;
}

export function EventUtilityLinks({ slug }: EventUtilityLinksProps) {
  return (
    <div className="flex flex-col items-start gap-2 border-t border-[var(--border-subtle)] pt-4">
      <ContactHostDialog slug={slug} />
      <ReportEventDialog slug={slug} />
    </div>
  );
}
