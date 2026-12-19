'use client';

import { X } from 'lucide-react';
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
  eventTitle: string;
}

export function ReportEventDialog({ eventTitle }: ReportEventDialogProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setErrorMessage(null);
      setSuccessMessage(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    startTransition(async () => {
      const result = await reportEventAction(reason);
      if (!result.ok) {
        setErrorMessage(
          result.error ?? 'Please describe the reason for reporting this event.',
        );
        return;
      }

      setReason('');
      setSuccessMessage('Thank you. Your report has been submitted.');
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <button
            type="button"
            className="inline-flex min-h-11 cursor-pointer items-center text-[13.5px] font-medium text-[var(--text-tertiary)] transition-colors hover:text-[var(--text-primary)] focus-visible:rounded focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:min-h-0"
          />
        }
      >
        Report Event
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),25rem)] rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>Report Event</DialogTitle>
            <DialogDescription className="mt-1">
              Let us know why you are reporting {eventTitle}.
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close report event dialog"
                className="size-11 rounded-lg md:size-8"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3">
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
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Describe the issue with this event..."
              className="mt-1.5 w-full rounded-lg border border-black/15 bg-white p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-neutral-900 focus:outline-none"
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

          <div className="flex items-center justify-end gap-2 pt-1">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11 md:h-9 md:min-h-0"
                />
              }
            >
              Close
            </DialogClose>
            <Button
              type="submit"
              variant="destructive"
              disabled={isPending}
              className="min-h-11 md:h-9 md:min-h-0"
            >
              {isPending ? 'Submitting...' : 'Submit Report'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
