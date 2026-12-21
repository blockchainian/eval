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
import {
  contactHostAction,
  reportEventAction,
} from '@/features/event-detail/actions';

interface HostDialogProps {
  slug: string;
  eventTitle: string;
}

export function ContactHostDialog({ slug, eventTitle }: HostDialogProps) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setError(null);
      setSent(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!message.trim()) {
      setError('Please enter a message for the host.');
      return;
    }

    startTransition(async () => {
      const result = await contactHostAction({ slug, message });
      if (!result.ok) {
        setError(result.error ?? 'Unable to send your message.');
        return;
      }

      setMessage('');
      setSent(true);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        type="button"
        className="flex min-h-11 items-center text-left text-[13.5px] font-medium text-[#7e838a] transition-colors hover:text-[#131517] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:min-h-0"
      >
        Contact the Host
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <DialogTitle>Contact the Host</DialogTitle>
        <DialogDescription className="mt-1">
          Send a message to the organizers of {eventTitle}.
        </DialogDescription>

        {sent ? (
          <div className="mt-4 space-y-4">
            <p
              role="status"
              className="rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800"
            >
              Your message has been sent to the host.
            </p>
            <div className="flex justify-end">
              <DialogClose
                render={<Button variant="secondary" type="button" />}
              >
                Done
              </DialogClose>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="contact-host-message"
                className="block text-xs font-medium text-[#5c6168]"
              >
                Message
              </label>
              <textarea
                id="contact-host-message"
                name="message"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Ask a question about the venue, schedule, or talks..."
                aria-invalid={error ? 'true' : undefined}
                className="mt-1.5 w-full rounded-lg border border-black/12 bg-white px-3 py-2 text-sm text-[#131517] placeholder:text-[#6b7078] focus:border-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900/15"
              />
            </div>

            {error ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {error}
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-1">
              <DialogClose
                render={<Button variant="secondary" type="button" />}
              >
                Cancel
              </DialogClose>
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

export function ReportEventDialog({ slug, eventTitle }: HostDialogProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setError(null);
      setSubmitted(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!reason.trim()) {
      setError('Please provide a reason for reporting this event.');
      return;
    }

    startTransition(async () => {
      const result = await reportEventAction({ slug, reason });
      if (!result.ok) {
        setError(result.error ?? 'Unable to submit report.');
        return;
      }

      setReason('');
      setSubmitted(true);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        type="button"
        className="flex min-h-11 items-center text-left text-[13.5px] font-medium text-[#7e838a] transition-colors hover:text-[#131517] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:min-h-0"
      >
        Report Event
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <DialogTitle>Report Event</DialogTitle>
        <DialogDescription className="mt-1">
          Let us know why you are reporting {eventTitle}.
        </DialogDescription>

        {submitted ? (
          <div className="mt-4 space-y-4">
            <p
              role="status"
              className="rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800"
            >
              Thank you. Your report has been submitted for review.
            </p>
            <div className="flex justify-end">
              <DialogClose
                render={<Button variant="secondary" type="button" />}
              >
                Done
              </DialogClose>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="report-event-reason"
                className="block text-xs font-medium text-[#5c6168]"
              >
                Reason
              </label>
              <textarea
                id="report-event-reason"
                name="reason"
                rows={4}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Describe the issue with this event..."
                aria-invalid={error ? 'true' : undefined}
                className="mt-1.5 w-full rounded-lg border border-black/12 bg-white px-3 py-2 text-sm text-[#131517] placeholder:text-[#6b7078] focus:border-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900/15"
              />
            </div>

            {error ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {error}
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-1">
              <DialogClose
                render={<Button variant="secondary" type="button" />}
              >
                Cancel
              </DialogClose>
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
