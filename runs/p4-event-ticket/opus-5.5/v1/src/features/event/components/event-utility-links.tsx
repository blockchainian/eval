import { contactHostAction, reportEventAction } from '@/features/event/actions';
import { TextEntryDialog } from '@/features/event/components/text-entry-dialog';

const linkClassName =
  'inline-flex items-center rounded-sm text-sm text-ink-secondary transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/20 focus-visible:outline-none max-md:min-h-11';

export function EventUtilityLinks() {
  return (
    <div className="flex flex-col items-start gap-1.5 border-t border-line pt-4 max-md:gap-2">
      <TextEntryDialog
        trigger="Contact the Host"
        triggerClassName={linkClassName}
        title="Contact the Host"
        description="Send a message to the event hosts. They will reply to your email."
        fieldLabel="Message"
        fieldType="textarea"
        placeholder="Write your question or note for the hosts"
        submitLabel="Send Message"
        successMessage="Your message has been sent to the hosts."
        action={contactHostAction}
      />
      <TextEntryDialog
        trigger="Report Event"
        triggerClassName={linkClassName}
        title="Report Event"
        description="Tell us what is wrong with this event. Reports are reviewed by our team."
        fieldLabel="Reason"
        fieldType="textarea"
        placeholder="Describe the issue with this event"
        submitLabel="Submit Report"
        successMessage="Thanks. Your report has been submitted."
        action={reportEventAction}
      />
    </div>
  );
}
