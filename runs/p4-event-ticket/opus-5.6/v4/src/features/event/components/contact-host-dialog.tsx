'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { SubmissionForm, submissionFieldClassName } from '@/components/ui/submission-form';
import { contactHost } from '@/features/event/actions';

export function ContactHostDialog() {
  return (
    <Dialog>
      <DialogTrigger className="cursor-pointer rounded-sm text-sm font-medium text-ink-secondary transition-colors outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/70 max-md:min-h-11">
        Contact the Host
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Contact the Host</DialogTitle>
        </DialogHeader>
        <DialogDescription>Ask a question about this event.</DialogDescription>

        <SubmissionForm
          action={contactHost}
          label="Message"
          submitLabel="Send Message"
          successMessage="Your message has been sent to the host."
          renderField={(fieldProps) => (
            <textarea
              {...fieldProps}
              name="message"
              rows={4}
              className={submissionFieldClassName}
            />
          )}
        />
      </DialogContent>
    </Dialog>
  );
}
