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
import {
  contactHostAction,
  reportEventAction,
} from '@/features/event-detail/actions';

interface CommunitySupportDialogsProps {
  eventTitle: string;
}

export function CommunitySupportDialogs({
  eventTitle,
}: CommunitySupportDialogsProps) {
  return (
    <div className="flex flex-col items-start gap-2 pt-2">
      <ContactHostDialog eventTitle={eventTitle} />
      <ReportEventDialog eventTitle={eventTitle} />
    </div>
  );
}

function ContactHostDialog({ eventTitle }: { eventTitle: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sentConfirmation, setSentConfirmation] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setIsOpen(nextOpen);
    if (!nextOpen) {
      setErrorMessage(null);
      setSentConfirmation(null);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSentConfirmation(null);

    startTransition(async () => {
      const result = await contactHostAction(messageText);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setMessageText('');
      setSentConfirmation('Your message has been sent to the host.');
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger className="inline-flex min-h-[24px] max-md:min-h-[44px] items-center text-[13px] font-medium text-[#5c6168] transition-colors hover:text-[#131517] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none">
        Contact the Host
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-6">
        <DialogTitle>Contact the Host</DialogTitle>
        <DialogDescription className="mt-1">
          Send a message to the organizers of {eventTitle}.
        </DialogDescription>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3">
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
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Ask a question about the venue, schedule, or talks..."
              className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-[14px] text-[#131517] placeholder:text-[#686d75] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none"
            />
          </div>

          {errorMessage ? (
            <p role="alert" className="text-[13px] font-medium text-red-600">
              {errorMessage}
            </p>
          ) : null}

          {sentConfirmation ? (
            <p role="status" className="text-[13px] font-medium text-emerald-700">
              {sentConfirmation}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="secondary"
                  className="max-md:min-h-[44px]"
                />
              }
            >
              Close
            </DialogClose>
            <Button
              type="submit"
              disabled={isPending}
              className="max-md:min-h-[44px]"
            >
              {isPending ? 'Sending...' : 'Send Message'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ReportEventDialog({ eventTitle }: { eventTitle: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [reasonText, setReasonText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedConfirmation, setSubmittedConfirmation] = useState<
    string | null
  >(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setIsOpen(nextOpen);
    if (!nextOpen) {
      setErrorMessage(null);
      setSubmittedConfirmation(null);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSubmittedConfirmation(null);

    startTransition(async () => {
      const result = await reportEventAction(reasonText);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setReasonText('');
      setSubmittedConfirmation('Thank you. Your report has been submitted.');
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger className="inline-flex min-h-[24px] max-md:min-h-[44px] items-center text-[13px] font-medium text-[#5c6168] transition-colors hover:text-[#131517] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none">
        Report Event
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-6">
        <DialogTitle>Report Event</DialogTitle>
        <DialogDescription className="mt-1">
          Let us know what is wrong with {eventTitle}.
        </DialogDescription>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3">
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
              onChange={(e) => setReasonText(e.target.value)}
              placeholder="Describe the issue with this event..."
              className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-[14px] text-[#131517] placeholder:text-[#686d75] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none"
            />
          </div>

          {errorMessage ? (
            <p role="alert" className="text-[13px] font-medium text-red-600">
              {errorMessage}
            </p>
          ) : null}

          {submittedConfirmation ? (
            <p role="status" className="text-[13px] font-medium text-emerald-700">
              {submittedConfirmation}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="secondary"
                  className="max-md:min-h-[44px]"
                />
              }
            >
              Close
            </DialogClose>
            <Button
              type="submit"
              variant="destructive"
              disabled={isPending}
              className="max-md:min-h-[44px]"
            >
              {isPending ? 'Submitting...' : 'Submit Report'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
