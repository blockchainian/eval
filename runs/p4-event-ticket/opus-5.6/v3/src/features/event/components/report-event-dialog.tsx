'use client';

import { useActionState, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { submitEventReport } from '@/features/event/actions';
import { IDLE_ACTION_STATE } from '@/types/action';

export function ReportEventDialog() {
  return (
    <Dialog>
      <DialogTrigger className="flex min-h-11 items-center rounded-sm text-sm/5 font-medium text-tertiary transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-neutral-900/60 md:min-h-5">
        Report Event
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Report Event</DialogTitle>
        <EventReportForm />
      </DialogContent>
    </Dialog>
  );
}

/** Mounted only while the dialog is open, so each opening starts from a clean form. */
function EventReportForm() {
  const [submissionState, submitForm, isPending] = useActionState(submitEventReport, IDLE_ACTION_STATE);
  const [submittedReason, setSubmittedReason] = useState('');
  const hasError = submissionState.status === 'error';

  function submitReport(formData: FormData) {
    setSubmittedReason(String(formData.get('reason') ?? ''));
    submitForm(formData);
  }

  return (
    <form action={submitReport} noValidate className="mt-4 flex flex-col gap-4">
      <FormField
        name="reason"
        label="Reason"
        errorMessage={hasError ? submissionState.message : undefined}
        // React resets the form after each submission; a failed one gets its text back.
        control={<textarea rows={4} defaultValue={hasError ? submittedReason : ''} />}
      />

      <Button type="submit" size="lg" disabled={isPending}>
        Submit Report
      </Button>

      {submissionState.status === 'success' && (
        <p role="status" className="text-sm text-secondary">
          {submissionState.message}
        </p>
      )}
    </form>
  );
}
