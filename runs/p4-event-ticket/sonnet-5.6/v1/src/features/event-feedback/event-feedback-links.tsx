import { ContactHostDialog } from '@/features/event-feedback/contact-host-dialog';
import { ReportEventDialog } from '@/features/event-feedback/report-event-dialog';

export function EventFeedbackLinks() {
  return (
    <section className="flex flex-col items-start gap-2">
      <ContactHostDialog />
      <ReportEventDialog />
    </section>
  );
}
