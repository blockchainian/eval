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
  eventSlug: string;
}

export function ReportEventDialog({ eventSlug }: ReportEventDialogProps) {
  const [open, setOpen] = useState(false);
  const [reasonText, setReasonText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setErrorMessage(null);
      setStatusMessage(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    startTransition(async () => {
      const result = await reportEventAction({
        slug: eventSlug,
        reason: reasonText,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setReasonText('');
      setStatusMessage('Thank you. Your report has been submitted.');
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <button
            type="button"
            className="inline-flex min-h-11 items-center text-left text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] md:min-h-7"
          />
        }
      >
        Report Event
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>Report Event</DialogTitle>
            <DialogDescription className="mt-1">
              Let us know why this event violates community guidelines.
            </DialogDescription>
          </div>

          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close report event dialog"
                className="min-h-11 min-w-11 shrink-0 rounded-full md:min-h-8 md:min-w-8 md:size-8"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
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
              value={reasonText}
              onChange={(e) => {
                setReasonText(e.target.value);
              }}
              placeholder="Describe the issue..."
              className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none transition-colors focus:border-neutral-400 focus:bg-white"
            />
          </div>

          {errorMessage ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {errorMessage}
            </p>
          ) : null}

          {statusMessage ? (
            <p role="status" className="text-xs font-medium text-emerald-700">
              {statusMessage}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11 md:min-h-9"
                />
              }
            >
              Cancel
            </DialogClose>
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
