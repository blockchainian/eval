'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  contactHostAction,
  reportEventAction,
} from '@/features/event-detail/actions';

export interface EventSupportDialogsProps {
  eventTitle: string;
  hostNames: string[];
}

export function EventSupportDialogs({
  eventTitle,
  hostNames,
}: EventSupportDialogsProps) {
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);

  return (
    <div className="flex flex-col items-start gap-2 md:gap-1">
      <button
        type="button"
        onClick={() => setIsContactOpen(true)}
        className="inline-flex min-h-11 items-center rounded text-[13.5px] font-medium text-[#5c6168] transition-colors outline-none hover:text-[#131517] focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:min-h-0 md:py-0.5"
      >
        Contact the Host
      </button>

      <button
        type="button"
        onClick={() => setIsReportOpen(true)}
        className="inline-flex min-h-11 items-center rounded text-[13.5px] font-medium text-[#5c6168] transition-colors outline-none hover:text-[#131517] focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:min-h-0 md:py-0.5"
      >
        Report Event
      </button>

      <ContactHostDialog
        open={isContactOpen}
        onOpenChange={setIsContactOpen}
        eventTitle={eventTitle}
        hostNames={hostNames}
      />

      <ReportEventDialog
        open={isReportOpen}
        onOpenChange={setIsReportOpen}
        eventTitle={eventTitle}
      />
    </div>
  );
}

interface ContactHostDialogProps {
  open: boolean;
  onOpenChange: (nextOpen: boolean) => void;
  eventTitle: string;
  hostNames: string[];
}

function ContactHostDialog({
  open,
  onOpenChange,
  eventTitle,
  hostNames,
}: ContactHostDialogProps) {
  const [messageText, setMessageText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();

  const hostSummary = hostNames.length > 0 ? hostNames.join(' and ') : 'the event hosts';

  function handleOpenChange(nextOpen: boolean) {
    setMessageText('');
    setErrorMessage(null);
    setIsSubmitted(false);
    onOpenChange(nextOpen);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    startTransition(async () => {
      const result = await contactHostAction(messageText);

      if (result.ok) {
        setIsSubmitted(true);
      } else {
        setErrorMessage(result.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <DialogTitle>Contact the Host</DialogTitle>

        {isSubmitted ? (
          <div className="mt-2 space-y-4">
            <DialogDescription role="status">
              Your message for {hostSummary} has been sent.
            </DialogDescription>

            <div className="flex justify-end">
              <Button type="button" onClick={() => handleOpenChange(false)}>
                Close
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-2 space-y-4">
            <DialogDescription>
              Send a message to {hostSummary} about {eventTitle}.
            </DialogDescription>

            <div>
              <label
                htmlFor="contact-host-message"
                className="block text-sm font-medium text-[#131517]"
              >
                Message
              </label>

              <textarea
                id="contact-host-message"
                name="message"
                rows={4}
                value={messageText}
                onChange={(event) => setMessageText(event.target.value)}
                placeholder="Ask a question or share a note with the hosts..."
                className="mt-1.5 w-full resize-none rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-[#131517] placeholder:text-[#7a7f86] focus:border-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-900/10"
              />

              {errorMessage ? (
                <p role="alert" className="mt-2 text-sm text-red-600">
                  {errorMessage}
                </p>
              ) : null}
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleOpenChange(false)}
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

interface ReportEventDialogProps {
  open: boolean;
  onOpenChange: (nextOpen: boolean) => void;
  eventTitle: string;
}

function ReportEventDialog({
  open,
  onOpenChange,
  eventTitle,
}: ReportEventDialogProps) {
  const [reasonText, setReasonText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setReasonText('');
    setErrorMessage(null);
    setIsSubmitted(false);
    onOpenChange(nextOpen);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    startTransition(async () => {
      const result = await reportEventAction(reasonText);

      if (result.ok) {
        setIsSubmitted(true);
      } else {
        setErrorMessage(result.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <DialogTitle>Report Event</DialogTitle>

        {isSubmitted ? (
          <div className="mt-2 space-y-4">
            <DialogDescription role="status">
              Thanks for letting us know. Your report for {eventTitle} has been submitted.
            </DialogDescription>

            <div className="flex justify-end">
              <Button type="button" onClick={() => handleOpenChange(false)}>
                Close
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-2 space-y-4">
            <DialogDescription>
              Tell us why you are reporting {eventTitle}.
            </DialogDescription>

            <div>
              <label
                htmlFor="report-event-reason"
                className="block text-sm font-medium text-[#131517]"
              >
                Reason
              </label>

              <textarea
                id="report-event-reason"
                name="reason"
                rows={4}
                value={reasonText}
                onChange={(event) => setReasonText(event.target.value)}
                placeholder="Describe the issue with this event..."
                className="mt-1.5 w-full resize-none rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-[#131517] placeholder:text-[#7a7f86] focus:border-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-900/10"
              />

              {errorMessage ? (
                <p role="alert" className="mt-2 text-sm text-red-600">
                  {errorMessage}
                </p>
              ) : null}
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleOpenChange(false)}
              >
                Cancel
              </Button>

              <Button type="submit" disabled={isPending}>
                {isPending ? 'Submitting...' : 'Submit Report'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
