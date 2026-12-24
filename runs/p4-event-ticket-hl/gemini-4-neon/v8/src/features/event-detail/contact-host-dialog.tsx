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
import { contactHostAction } from '@/features/event-detail/event-actions';

export function ContactHostDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setIsOpen(nextOpen);

    if (!nextOpen) {
      setMessageText('');
      setErrorMessage(null);
      setIsSubmitted(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedMessage = messageText.trim();
    if (!trimmedMessage) {
      setErrorMessage('Please enter a message for the host.');
      return;
    }

    setErrorMessage(null);

    startTransition(async () => {
      const result = await contactHostAction(trimmedMessage);

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setIsSubmitted(true);
      setMessageText('');
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger className="flex min-h-11 items-center text-[13px] font-medium text-[#5c6168] transition-colors hover:text-[#131517] md:min-h-0">
        Contact the Host
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <DialogTitle>Contact the Host</DialogTitle>
        <DialogDescription className="mt-1">
          Send a message to the event organizers with any questions about this
          event.
        </DialogDescription>

        {isSubmitted ? (
          <div className="mt-4 space-y-4">
            <p
              role="status"
              className="rounded-xl bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900"
            >
              Your message has been sent to the host.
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
                htmlFor="contact-host-message"
                className="block text-[13px] font-medium text-[#131517]"
              >
                Message
              </label>
              <textarea
                id="contact-host-message"
                name="message"
                rows={4}
                value={messageText}
                onChange={(event) => {
                  setMessageText(event.target.value);
                  if (errorMessage) {
                    setErrorMessage(null);
                  }
                }}
                aria-invalid={Boolean(errorMessage)}
                placeholder="Ask about schedule, venue access, or registration..."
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
              <Button type="submit" disabled={isPending}>
                {isPending ? 'Sending...' : 'Send Message'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
