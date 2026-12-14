'use client';

import { useState, useTransition } from 'react';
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
  const [reason, setReason] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setErrorMessage(null);
      setSubmitted(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    startTransition(async () => {
      const result = await reportEventAction({
        slug: eventSlug,
        reason,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setReason('');
      setSubmitted(true);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <button
            type="button"
            className="inline-flex min-h-11 items-center text-left text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] md:min-h-0"
          />
        }
      >
        Report Event
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-6">
        <DialogTitle>Report Event</DialogTitle>
        <DialogDescription className="mt-1">
          Let our trust and safety team know what looks wrong with {eventTitle}.
        </DialogDescription>

        {submitted ? (
          <div className="mt-4 space-y-4">
            <p className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">
              Thanks for letting us know. Your report has been submitted.
            </p>
            <div className="flex justify-end">
              <DialogClose
                render={<Button type="button" className="h-11 md:h-9" />}
              >
                Done
              </DialogClose>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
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
                onChange={(e) => {
                  setReason(e.target.value);
                }}
                placeholder="Describe the issue with this event..."
                className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-[var(--text-primary)] outline-none transition-colors focus:border-neutral-400 focus:ring-2 focus:ring-neutral-900/10"
              />
            </div>

            {errorMessage ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {errorMessage}
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-2">
              <DialogClose
                render={
                  <Button
                    type="button"
                    variant="secondary"
                    className="h-11 md:h-9"
                  />
                }
              >
                Cancel
              </DialogClose>
              <Button
                type="submit"
                variant="destructive"
                disabled={isPending}
                className="h-11 md:h-9"
              >
                {isPending ? 'Submitting...' : 'Submit Report'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
