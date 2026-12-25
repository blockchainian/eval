'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { reportEventAction } from '@/features/event-detail/event-actions';

export function ReportEventDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const [reasonText, setReasonText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setIsOpen(nextOpen);

    if (!nextOpen) {
      setReasonText('');
      setErrorMessage(null);
      setIsSubmitted(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedReason = reasonText.trim();
    if (!trimmedReason) {
      setErrorMessage('Please provide a reason for reporting this event.');
      return;
    }

    setErrorMessage(null);

    startTransition(async () => {
      const result = await reportEventAction(trimmedReason);

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setIsSubmitted(true);
      setReasonText('');
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger className="flex min-h-11 items-center text-[13px] font-medium text-[#5c6168] transition-colors hover:text-[#131517] md:min-h-0">
        Report Event
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <DialogTitle>Report Event</DialogTitle>
        <DialogDescription className="mt-1">
          Let us know why this event should be reviewed by our moderation team.
        </DialogDescription>

        {isSubmitted ? (
          <div className="mt-4 space-y-4">
            <p
              role="status"
              className="rounded-xl bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900"
            >
              Thank you. Your report has been submitted for review.
            </p>

            <div className="flex justify-end">
              <Button
                type="button"
                variant="default"
                onClick={() => handleOpenChange(false)}
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
            <div>
              <label
                htmlFor="report-event-reason"
                className="block text-[13px] font-medium text-[#131517]"
              >
                Reason
              </label>
              <textarea
                id="report-event-reason"
                name="reason"
                rows={4}
                value={reasonText}
                onChange={(event) => {
                  setReasonText(event.target.value);
                  if (errorMessage) {
                    setErrorMessage(null);
                  }
                }}
                aria-invalid={Boolean(errorMessage)}
                placeholder="Describe the issue with this event..."
                className="mt-1.5 block w-full resize-none rounded-xl border border-black/[0.12] bg-white px-3 py-2 text-sm text-[#131517] placeholder:text-[#6a7078] focus:border-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900/15"
              />

              {errorMessage ? (
                <p
                  role="alert"
                  className="mt-1.5 text-[12.5px] font-medium text-red-700"
                >
                  {errorMessage}
                </p>
              ) : null}
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" variant="destructive" disabled={isPending}>
                {isPending ? 'Submitting...' : 'Submit Report'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
