import { FormDialog } from '@/components/ui/form-dialog';
import { contactHostAction, reportEventAction } from '@/features/event/actions';

const FEEDBACK_TRIGGER_CLASS_NAME =
  'flex h-11 items-center rounded-sm text-sm font-medium text-tertiary transition-colors outline-none hover:text-secondary focus-visible:ring-2 focus-visible:ring-primary md:h-7';

export function EventFeedbackLinks() {
  return (
    <div className="mt-[18px] flex flex-col items-start gap-2 md:gap-0">
      <FormDialog
        triggerClassName={FEEDBACK_TRIGGER_CLASS_NAME}
        title="Contact the Host"
        description="Ask the host a question about this event."
        submitLabel="Send Message"
        successMessage="Your message has been sent to the host."
        submitAction={contactHostAction}
        field={{ name: 'message', label: 'Message', control: 'textarea' }}
      >
        Contact the Host
      </FormDialog>

      <FormDialog
        triggerClassName={FEEDBACK_TRIGGER_CLASS_NAME}
        title="Report Event"
        description="Tell us what is wrong with this event."
        submitLabel="Submit Report"
        successMessage="Thanks, your report has been submitted."
        submitAction={reportEventAction}
        field={{ name: 'reason', label: 'Reason', control: 'textarea' }}
      >
        Report Event
      </FormDialog>
    </div>
  );
}
