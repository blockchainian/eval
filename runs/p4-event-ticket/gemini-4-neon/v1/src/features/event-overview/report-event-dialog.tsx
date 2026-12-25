'use client';

import { X } from 'lucide-react';
import { type FormEvent, useId, useState, useTransition } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { reportEventAction } from '@/features/event-overview/event-overview-actions';

interface ReportEventDialogProps {
  slug: string;
}

export function ReportEventDialog({ slug }: ReportEventDialogProps) {
  const textareaId = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    setErrorMessage(null);
    setConfirmationMessage(null);
    if (!nextOpen) {
      setReason('');
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setConfirmationMessage(null);

    startTransition(async () => {
      const result = await reportEventAction({ slug, reason });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setReason('');
      setConfirmationMessage('Thank you. Your report has been submitted.');
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger className="inline-flex min-h-11 items-center text-left text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 motion-reduce:transition-none md:min-h-8">
        Report Event
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>Report Event</DialogTitle>
            <DialogDescription className="mt-1">
              Let us know why this event should be reviewed.
            </DialogDescription>
          </div>

          <DialogClose
            aria-label="Close dialog"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3">
          <div className="space-y-1.5">
            <label
              htmlFor={textareaId}
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Reason
            </label>
            <textarea
              id={textareaId}
              name="reason"
              rows={4}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                if (errorMessage) {
                  setErrorMessage(null);
                }
              }}
              placeholder="Describe the issue with this event..."
              aria-invalid={errorMessage ? true : undefined}
              className="w-full resize-none rounded-xl border border-neutral-200 bg-[var(--surface-elevated)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-900/10"
            />
          </div>

          {errorMessage ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {errorMessage}
            </p>
          ) : null}

          {confirmationMessage ? (
            <p role="status" className="text-xs font-medium text-emerald-700">
              {confirmationMessage}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <DialogClose
              className={buttonVariants({ variant: 'ghost', size: 'sm' })}
            >
              Cancel
            </DialogClose>
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? 'Submitting...' : 'Submit Report'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
