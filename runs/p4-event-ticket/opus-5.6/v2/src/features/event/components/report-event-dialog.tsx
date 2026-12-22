'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogSuccess,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { submitEventReport } from '@/features/event/actions/submit-event-report';

function ReportEventForm() {
  const [submission, submitForm, isPending] = useActionState(submitEventReport, { status: 'idle' });

  if (submission.status === 'success') {
    return <DialogSuccess>Your report has been submitted.</DialogSuccess>;
  }

  return (
    <form action={submitForm} noValidate className="mt-4 flex flex-col gap-4">
      <FormField
        label="Reason"
        errorMessage={submission.status === 'error' ? submission.message : undefined}
      >
        {(controlProps) => (
          <textarea
            {...controlProps}
            name="reason"
            rows={4}
            required
            defaultValue={submission.status === 'error' ? submission.submittedText : ''}
          />
        )}
      </FormField>

      <Button type="submit" size="lg" disabled={isPending}>
        Submit Report
      </Button>
    </form>
  );
}

export function ReportEventDialog() {
  return (
    <Dialog>
      <DialogTrigger className="cursor-pointer rounded-sm text-sm text-secondary transition-colors hover:text-primary max-md:min-h-11">
        Report Event
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Report Event</DialogTitle>
        <DialogDescription className="mt-1">Tell us what is wrong with this event.</DialogDescription>
        <ReportEventForm />
      </DialogContent>
    </Dialog>
  );
}
