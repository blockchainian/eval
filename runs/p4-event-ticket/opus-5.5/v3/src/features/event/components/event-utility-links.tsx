import { FormDialog } from '@/components/ui/form-dialog';
import { contactHost, reportEvent } from '@/features/event/actions';
import { cn } from '@/utils/cn';

const linkClassName =
  'inline-flex items-center text-sm text-ink-secondary transition-colors hover:text-ink hover:underline underline-offset-2 max-md:min-h-11 max-md:min-w-11';

export function EventUtilityLinks({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-hairline pt-4', className)}>
      <FormDialog
        trigger="Contact the Host"
        triggerClassName={linkClassName}
        title="Contact the Host"
        description="Send a message to the event hosts."
        field={{ name: 'message', label: 'Message', kind: 'textarea', placeholder: 'Write your message…' }}
        submitLabel="Send Message"
        action={contactHost}
      />
      <FormDialog
        trigger="Report Event"
        triggerClassName={linkClassName}
        title="Report Event"
        description="Let us know what is wrong with this event."
        field={{ name: 'reason', label: 'Reason', kind: 'textarea', placeholder: 'Describe the issue…' }}
        submitLabel="Submit Report"
        action={reportEvent}
      />
    </div>
  );
}
