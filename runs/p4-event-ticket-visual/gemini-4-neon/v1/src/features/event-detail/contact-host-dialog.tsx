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
import { contactHostAction } from '@/features/event-detail/actions';

interface ContactHostDialogProps {
  eventSlug: string;
  eventTitle: string;
}

export function ContactHostDialog({
  eventSlug,
  eventTitle,
}: ContactHostDialogProps) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sentNotice, setSentNotice] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setErrorMessage(null);
      setSentNotice(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    startTransition(async () => {
      const result = await contactHostAction({
        slug: eventSlug,
        message,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setMessage('');
      setSentNotice(true);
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
        Contact the Host
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-6">
        <DialogTitle>Contact the Host</DialogTitle>
        <DialogDescription className="mt-1">
          Send a question to the hosts of {eventTitle}.
        </DialogDescription>

        {sentNotice ? (
          <div className="mt-4 space-y-4">
            <p className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">
              Your message has been sent to the event hosts.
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
                htmlFor="contact-host-message"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Message
              </label>
              <textarea
                id="contact-host-message"
                name="message"
                rows={4}
                required
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                }}
                placeholder="Ask about venue access, schedule, or talks..."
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
                disabled={isPending}
                className="h-11 md:h-9"
              >
                {isPending ? 'Sending...' : 'Send Message'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
