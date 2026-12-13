import { TextFormDialog } from '@/components/text-form-dialog';
import { contactHost, reportEvent } from '@/features/event/actions';

const linkClassName =
  'inline-flex min-h-11 items-center rounded-md text-sm text-ink-secondary transition-colors hover:text-ink hover:underline underline-offset-4 md:min-h-8';

export function EventUtilityLinks() {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-hairline pt-3">
      <TextFormDialog
        trigger="Contact the Host"
        triggerClassName={linkClassName}
        title="Contact the Host"
        description="Your message will be sent to the event hosts."
        fieldLabel="Message"
        fieldType="textarea"
        placeholder="Write your question or note…"
        submitLabel="Send Message"
        successMessage="Message sent. The host will get back to you by email."
        action={contactHost}
      />
      <TextFormDialog
        trigger="Report Event"
        triggerClassName={linkClassName}
        title="Report Event"
        description="Let us know what's wrong with this event. Reports are reviewed by our team."
        fieldLabel="Reason"
        fieldType="textarea"
        placeholder="Describe the issue…"
        submitLabel="Submit Report"
        successMessage="Thanks, your report has been submitted."
        action={reportEvent}
      />
    </div>
  );
}
