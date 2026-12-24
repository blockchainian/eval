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
import { contactHostAction } from '@/features/event-overview/event-overview-actions';

interface ContactHostDialogProps {
  slug: string;
}

export function ContactHostDialog({ slug }: ContactHostDialogProps) {
  const textareaId = useId();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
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
      setMessage('');
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setConfirmationMessage(null);

    startTransition(async () => {
      const result = await contactHostAction({ slug, message });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setMessage('');
      setConfirmationMessage('Your message has been sent to the host.');
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger className="inline-flex min-h-11 items-center text-left text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 motion-reduce:transition-none md:min-h-8">
        Contact the Host
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>Contact the Host</DialogTitle>
            <DialogDescription className="mt-1">
              Send a message directly to the event organizers.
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
              Message
            </label>
            <textarea
              id={textareaId}
              name="message"
              rows={4}
              value={message}
              onChange={(event) => {
                setMessage(event.target.value);
                if (errorMessage) {
                  setErrorMessage(null);
                }
              }}
              placeholder="Write your question or note for the host..."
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
              {isPending ? 'Sending...' : 'Send Message'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
