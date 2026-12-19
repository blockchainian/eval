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

interface UtilityLinksProps {
  eventTitle: string;
}

export function UtilityLinks({ eventTitle }: UtilityLinksProps) {
  const [contactOpen, setContactOpen] = useState(false);
  const [contactMessage, setContactMessage] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSuccess, setContactSuccess] = useState(false);
  const [isSendingContact, startContactTransition] = useTransition();

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportSuccess, setReportSuccess] = useState(false);
  const [isSendingReport, startReportTransition] = useTransition();

  function handleContactOpenChange(nextOpen: boolean) {
    setContactOpen(nextOpen);
    if (!nextOpen) {
      setContactError(null);
      setContactSuccess(false);
    }
  }

  function handleReportOpenChange(nextOpen: boolean) {
    setReportOpen(nextOpen);
    if (!nextOpen) {
      setReportError(null);
      setReportSuccess(false);
    }
  }

  function handleContactSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setContactError(null);
    setContactSuccess(false);

    startContactTransition(async () => {
      const result = await contactHostAction({ message: contactMessage });
      if (!result.ok) {
        setContactError(result.error);
        return;
      }

      setContactMessage('');
      setContactSuccess(true);
    });
  }

  function handleReportSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReportError(null);
    setReportSuccess(false);

    startReportTransition(async () => {
      const result = await reportEventAction({ reason: reportReason });
      if (!result.ok) {
        setReportError(result.error);
        return;
      }

      setReportReason('');
      setReportSuccess(true);
    });
  }

  return (
    <div className="flex flex-col items-start gap-2 pt-1">
      <Dialog open={contactOpen} onOpenChange={handleContactOpenChange}>
        <DialogTrigger
          render={
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-md px-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:min-h-0 md:px-0"
            />
          }
        >
          Contact the Host
        </DialogTrigger>

        <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-6">
          <DialogTitle>Contact the Host</DialogTitle>
          <DialogDescription className="mt-1">
            Send a message to the organizers of {eventTitle}.
          </DialogDescription>

          <form onSubmit={handleContactSubmit} noValidate className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="contact-host-message"
                className="block text-xs font-medium text-[var(--text-primary)]"
              >
                Message
              </label>
              <textarea
                id="contact-host-message"
                name="message"
                rows={4}
                value={contactMessage}
                onChange={(event) => setContactMessage(event.target.value)}
                placeholder="Ask a question about the event, venue, or schedule..."
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-neutral-900/30 focus:bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900/10"
              />
            </div>

            {contactError ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {contactError}
              </p>
            ) : null}

            {contactSuccess ? (
              <p role="status" className="text-xs font-medium text-emerald-700">
                Your message has been sent to the host.
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-2">
              <DialogClose
                render={
                  <Button type="button" variant="secondary" className="min-h-11 md:min-h-9" />
                }
              >
                Close
              </DialogClose>
              <Button
                type="submit"
                disabled={isSendingContact}
                className="min-h-11 md:min-h-9"
              >
                {isSendingContact ? 'Sending...' : 'Send Message'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={reportOpen} onOpenChange={handleReportOpenChange}>
        <DialogTrigger
          render={
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-md px-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:min-h-0 md:px-0"
            />
          }
        >
          Report Event
        </DialogTrigger>

        <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-6">
          <DialogTitle>Report Event</DialogTitle>
          <DialogDescription className="mt-1">
            Let us know why you are reporting {eventTitle}.
          </DialogDescription>

          <form onSubmit={handleReportSubmit} noValidate className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="report-event-reason"
                className="block text-xs font-medium text-[var(--text-primary)]"
              >
                Reason
              </label>
              <textarea
                id="report-event-reason"
                name="reason"
                rows={4}
                value={reportReason}
                onChange={(event) => setReportReason(event.target.value)}
                placeholder="Describe the issue with this event..."
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-neutral-900/30 focus:bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900/10"
              />
            </div>

            {reportError ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {reportError}
              </p>
            ) : null}

            {reportSuccess ? (
              <p role="status" className="text-xs font-medium text-emerald-700">
                Thank you. Your report has been submitted.
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-2">
              <DialogClose
                render={
                  <Button type="button" variant="secondary" className="min-h-11 md:min-h-9" />
                }
              >
                Close
              </DialogClose>
              <Button
                type="submit"
                variant="destructive"
                disabled={isSendingReport}
                className="min-h-11 md:min-h-9"
              >
                {isSendingReport ? 'Submitting...' : 'Submit Report'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
