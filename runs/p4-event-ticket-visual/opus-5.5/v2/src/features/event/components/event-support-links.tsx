import { FormDialog } from '@/components/form-dialog';
import { contactHostAction, reportEventAction } from '@/features/event/actions';

const LINK_CLASS_NAME =
  '-mx-1 flex min-h-11 items-center self-start rounded px-1 text-sm font-medium text-ink-tertiary outline-none transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/25 md:min-h-7';

export function EventSupportLinks({ eventTitle }: { eventTitle: string }) {
  return (
    <div className="-mt-3 flex flex-col gap-2 md:gap-0">
      <FormDialog
        trigger={<button type="button" className={LINK_CLASS_NAME} />}
        triggerLabel="Contact the Host"
        title="Contact the Host"
        description={`Send a message to the hosts of ${eventTitle}.`}
        field={{ name: 'message', label: 'Message', kind: 'textarea', placeholder: 'Write your message…' }}
        submitLabel="Send Message"
        action={contactHostAction}
      />
      <FormDialog
        trigger={<button type="button" className={LINK_CLASS_NAME} />}
        triggerLabel="Report Event"
        title="Report Event"
        description={`Let us know what is wrong with ${eventTitle}.`}
        field={{ name: 'reason', label: 'Reason', kind: 'textarea', placeholder: 'Describe the issue…' }}
        submitLabel="Submit Report"
        action={reportEventAction}
      />
    </div>
  );
}
