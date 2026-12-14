import { FormDialog } from '@/components/form-dialog';
import { contactHostAction, reportEventAction } from '@/features/event/actions/event-actions';

interface EventSupportLinksProps {
  eventSlug: string;
}

const linkClassName =
  'flex h-7 items-center rounded-md text-[13.5px] font-medium text-ink-tertiary outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/20 max-md:h-11';

export function EventSupportLinks({ eventSlug }: EventSupportLinksProps) {
  return (
    <div className="flex flex-col items-start gap-2 md:gap-0">
      <FormDialog
        trigger="Contact the Host"
        triggerClassName={linkClassName}
        title="Contact the Host"
        description="Send a message to the hosts of this event."
        field={{ name: 'message', label: 'Message', kind: 'textarea', placeholder: 'Write your message…' }}
        submitLabel="Send Message"
        action={contactHostAction.bind(null, eventSlug)}
      />
      <FormDialog
        trigger="Report Event"
        triggerClassName={linkClassName}
        title="Report Event"
        description="Let us know if something about this event is inappropriate or misleading."
        field={{ name: 'reason', label: 'Reason', kind: 'textarea', placeholder: 'Describe the issue…' }}
        submitLabel="Submit Report"
        action={reportEventAction.bind(null, eventSlug)}
      />
    </div>
  );
}
