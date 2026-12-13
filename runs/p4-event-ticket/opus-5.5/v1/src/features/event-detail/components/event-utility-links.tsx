import { contactHost, reportEventIssue } from '@/features/event-detail/actions';
import { MessageDialog } from '@/features/event-detail/components/message-dialog';

export function EventUtilityLinks({ hostNames }: { hostNames: string[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 border-t border-hairline pt-3">
      <MessageDialog
        triggerLabel="Contact the Host"
        title="Contact the Host"
        description={`Send a question to ${hostNames.join(' and ')}. They'll reply to your email.`}
        fieldName="message"
        fieldLabel="Message"
        placeholder="Hi! I had a question about the event…"
        submitLabel="Send Message"
        successTitle="Message sent"
        action={contactHost}
      />
      <MessageDialog
        triggerLabel="Report Event"
        title="Report Event"
        description="Tell us what's wrong with this event. Reports are confidential."
        fieldName="reason"
        fieldLabel="Reason"
        placeholder="Describe the issue"
        submitLabel="Submit Report"
        successTitle="Report submitted"
        action={reportEventIssue}
      />
    </div>
  );
}
