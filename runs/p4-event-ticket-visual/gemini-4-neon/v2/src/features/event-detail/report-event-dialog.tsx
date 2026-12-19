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
import { reportEventAction } from '@/features/event-detail/actions';

interface ReportEventDialogProps {
  slug: string;
  eventTitle: string;
}

export function ReportEventDialog({
  slug,
  eventTitle,
}: ReportEventDialogProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    startTransition(async () => {
      const result = await reportEventAction({
        slug,
        reason: reason.trim(),
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setReason('');
      setSuccessMessage('Thank you. Your report has been submitted.');
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);

        if (!nextOpen) {
          setErrorMessage(null);
          setSuccessMessage(null);
        }
      }}
    >
      <DialogTrigger
        render={
          <button
            type="button"
            className="inline-flex min-h-11 items-center text-left text-[13px] font-medium text-[var(--text-tertiary)] transition-colors hover:text-[var(--text-primary)] focus-visible:rounded focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:min-h-0"
          />
        }
      >
        Report Event
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)] p-5">
        <DialogTitle>Report Event</DialogTitle>
        <DialogDescription className="mt-1">
          Let us know what is wrong with {eventTitle}.
        </DialogDescription>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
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
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Describe the issue..."
              className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-white p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-neutral-900 focus:outline-none"
            />
          </div>

          {errorMessage ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {errorMessage}
            </p>
          ) : null}

          {successMessage ? (
            <p role="status" className="text-xs font-medium text-emerald-700">
              {successMessage}
            </p>
          ) : null}

          <div className="mt-1 flex justify-end gap-2">
            <DialogClose
              render={
                <Button type="button" variant="secondary" className="min-h-11 md:min-h-0" />
              }
            >
              Close
            </DialogClose>
            <Button
              type="submit"
              variant="destructive"
              disabled={isPending}
              className="min-h-11 md:min-h-0"
            >
              {isPending ? 'Submitting...' : 'Submit Report'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
