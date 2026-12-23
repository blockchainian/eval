'use client';

import { type FormEvent, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { reportEventAction } from '@/features/event-detail/actions';

interface ReportEventDialogProps {
  eventSlug: string;
  eventTitle: string;
}

export function ReportEventDialog({
  eventSlug,
  eventTitle,
}: ReportEventDialogProps) {
  const [open, setOpen] = useState(false);
  const [reasonInput, setReasonInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmationText, setConfirmationText] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setErrorMessage(null);
      setConfirmationText(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setConfirmationText(null);

    startTransition(async () => {
      const result = await reportEventAction(eventSlug, reasonInput);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setReasonInput('');
      setConfirmationText('Thank you. Your report has been submitted.');
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <button
            type="button"
            className="inline-flex min-h-11 items-center text-left text-[13px] font-medium text-[var(--text-tertiary)] transition-colors hover:text-[var(--text-primary)] md:min-h-0"
          >
            Report Event
          </button>
        }
      />

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)] p-5">
        <DialogTitle>Report Event</DialogTitle>
        <DialogDescription className="mt-1">
          Let us know why you are reporting {eventTitle}.
        </DialogDescription>

        <form onSubmit={handleSubmit} noValidate className="mt-4 flex flex-col gap-3">
          <div>
            <label
              htmlFor="report-event-reason"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Reason
            </label>
            <textarea
              id="report-event-reason"
              name="reason"
              rows={4}
              value={reasonInput}
              onChange={(e) => setReasonInput(e.target.value)}
              placeholder="Describe the issue with this event..."
              className="mt-1.5 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10"
            />
          </div>

          {errorMessage ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {errorMessage}
            </p>
          ) : null}

          {confirmationText ? (
            <p role="status" className="text-xs font-medium text-emerald-700">
              {confirmationText}
            </p>
          ) : null}

          <div className="mt-2 flex items-center justify-end gap-2">
            <DialogClose
              render={
                <Button type="button" variant="secondary" className="min-h-11 md:min-h-9">
                  Close
                </Button>
              }
            />
            <Button
              type="submit"
              variant="destructive"
              disabled={isPending}
              className="min-h-11 md:min-h-9"
            >
              {isPending ? 'Submitting...' : 'Submit Report'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
