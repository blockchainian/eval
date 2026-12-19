import { FormDialog } from '@/components/form-dialog';
import { contactHost, reportEvent } from '@/features/event/actions';

const linkClassName =
  'inline-flex items-center text-sm text-fg-secondary transition-colors hover:text-fg max-md:min-h-11';

export function EventUtilityLinks() {
  return (
    <div className="flex flex-col items-start gap-1 border-t border-line pt-3 max-md:gap-2">
      <FormDialog
        trigger={<button type="button" className={linkClassName}>Contact the Host</button>}
        title="Contact the Host"
        description="Send a message to the hosts of this event."
        submitLabel="Send Message"
        field={{ name: 'message', label: 'Message', kind: 'textarea', placeholder: 'Write your message…' }}
        action={contactHost}
      />
      <FormDialog
        trigger={<button type="button" className={linkClassName}>Report Event</button>}
        title="Report Event"
        description="Tell us what is wrong with this event. Reports are reviewed by our team."
        submitLabel="Submit Report"
        field={{ name: 'reason', label: 'Reason', kind: 'textarea', placeholder: 'Describe the issue…' }}
        action={reportEvent}
      />
    </div>
  );
}
