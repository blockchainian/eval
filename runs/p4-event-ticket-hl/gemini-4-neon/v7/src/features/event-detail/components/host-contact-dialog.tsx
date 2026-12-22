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
import { contactHostAction } from '@/features/event-detail/actions';

interface HostContactDialogProps {
  eventSlug: string;
  eventTitle: string;
}

export function HostContactDialog({
  eventSlug,
  eventTitle,
}: HostContactDialogProps) {
  const [open, setOpen] = useState(false);
  const [messageInput, setMessageInput] = useState('');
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
      const result = await contactHostAction(eventSlug, messageInput);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setMessageInput('');
      setConfirmationText('Your message has been sent to the host.');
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
            Contact the Host
          </button>
        }
      />

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)] p-5">
        <DialogTitle>Contact the Host</DialogTitle>
        <DialogDescription className="mt-1">
          Send a message to the organizers of {eventTitle}.
        </DialogDescription>

        <form onSubmit={handleSubmit} noValidate className="mt-4 flex flex-col gap-3">
          <div>
            <label
              htmlFor="contact-host-message"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Message
            </label>
            <textarea
              id="contact-host-message"
              name="message"
              rows={4}
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              placeholder="Write your question for the host..."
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
              disabled={isPending}
              className="min-h-11 md:min-h-9"
            >
              {isPending ? 'Sending...' : 'Send Message'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
