import { FormDialog } from '@/components/form-dialog';
import { contactHost, fileReport } from '@/features/event-detail/event-actions';

const linkTriggerClassName =
  'tap-target inline-flex items-center self-start rounded text-sm font-medium text-ink-tertiary outline-none transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/20';

export function EventLinks({ eventTitle }: { eventTitle: string }) {
  return (
    <div className="flex flex-col gap-2 md:-mt-1.5">
      <FormDialog
        trigger="Contact the Host"
        triggerClassName={linkTriggerClassName}
        title="Contact the Host"
        description={`Send a message to the hosts of ${eventTitle}.`}
        field={{ name: 'message', label: 'Message', kind: 'textarea', placeholder: 'Write your message…' }}
        submitLabel="Send Message"
        action={contactHost}
      />
      <FormDialog
        trigger="Report Event"
        triggerClassName={linkTriggerClassName}
        title="Report Event"
        description={`Let us know what is wrong with ${eventTitle}.`}
        field={{ name: 'reason', label: 'Reason', kind: 'textarea', placeholder: 'Describe the problem…' }}
        submitLabel="Submit Report"
        action={fileReport}
      />
    </div>
  );
}
