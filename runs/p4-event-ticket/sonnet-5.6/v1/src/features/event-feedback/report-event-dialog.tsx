'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { submitEventReport } from '@/features/event-feedback/actions';

export function ReportEventDialog() {
  return (
    <Dialog>
      <DialogTrigger className="inline-flex min-h-11 min-w-11 items-center rounded-sm text-sm text-[var(--text-secondary)] underline-offset-4 transition-colors outline-none hover:text-[var(--text-primary)] hover:underline focus-visible:ring-2 focus-visible:ring-neutral-900/20 motion-reduce:transition-none md:min-h-7">
        Report Event
      </DialogTrigger>
      <DialogContent className="motion-reduce:transition-none">
        <DialogTitle>Report Event</DialogTitle>
        <DialogDescription className="mt-1">Tell us what is wrong with this event.</DialogDescription>
        <ReportEventForm />
      </DialogContent>
    </Dialog>
  );
}

function ReportEventForm() {
  const [reason, setReason] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    setErrorMessage(null);

    startTransition(async () => {
      const result = await submitEventReport(reason);
      if (result.ok) {
        setIsSubmitted(true);
      } else {
        setErrorMessage(result.error);
      }
    });
  }

  if (isSubmitted) {
    return (
      <div className="mt-4 flex flex-col items-end gap-4">
        <p role="status" className="self-start text-sm">
          Report submitted.
        </p>
        <DialogClose render={<Button variant="secondary" size="lg" />}>Done</DialogClose>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2">
      <label htmlFor="report-event-reason" className="text-sm font-medium">
        Reason
      </label>
      <textarea
        id="report-event-reason"
        rows={4}
        value={reason}
        onChange={(changeEvent) => setReason(changeEvent.target.value)}
        aria-invalid={errorMessage !== null}
        aria-describedby={errorMessage ? 'report-event-reason-error' : undefined}
        className="w-full resize-none rounded-lg border border-neutral-200 bg-white p-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:text-sm"
      />
      {errorMessage ? (
        <p id="report-event-reason-error" role="alert" className="text-sm text-red-700">
          {errorMessage}
        </p>
      ) : null}

      <div className="mt-2 flex justify-end gap-2">
        <DialogClose render={<Button variant="secondary" size="lg" />}>Cancel</DialogClose>
        <Button type="submit" size="lg" disabled={isPending}>
          Submit Report
        </Button>
      </div>
    </form>
  );
}
