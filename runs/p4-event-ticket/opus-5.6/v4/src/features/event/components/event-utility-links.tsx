import { ContactHostDialog } from '@/features/event/components/contact-host-dialog';
import { ReportEventDialog } from '@/features/event/components/report-event-dialog';

export function EventUtilityLinks() {
  return (
    <div className="flex flex-col items-start gap-2 border-t border-hairline pt-4">
      <ContactHostDialog />
      <ReportEventDialog />
    </div>
  );
}
