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
import { submitEventReport } from '@/features/event/actions';

export function ReportEventDialog() {
  return (
    <Dialog>
      <DialogTrigger className="cursor-pointer rounded-sm text-sm font-medium text-ink-secondary transition-colors outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/70 max-md:min-h-11">
        Report Event
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report Event</DialogTitle>
        </DialogHeader>
        <DialogDescription>Tell us what is wrong with this event.</DialogDescription>

        <SubmissionForm
          action={submitEventReport}
          label="Reason"
          submitLabel="Submit Report"
          successMessage="Thanks. Your report has been submitted."
          renderField={(fieldProps) => (
            <textarea
              {...fieldProps}
              name="reason"
              rows={4}
              className={submissionFieldClassName}
            />
          )}
        />
      </DialogContent>
    </Dialog>
  );
}
