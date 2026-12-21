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

interface EventMetaDialogsProps {
  eventTitle: string;
}

export function EventMetaDialogs({ eventTitle }: EventMetaDialogsProps) {
  const [contactOpen, setContactOpen] = useState(false);
  const [contactMessage, setContactMessage] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSent, setContactSent] = useState(false);
  const [contactPending, startContactTransition] = useTransition();

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportSent, setReportSent] = useState(false);
  const [reportPending, startReportTransition] = useTransition();

  function handleContactOpenChange(nextOpen: boolean) {
    setContactOpen(nextOpen);
    if (!nextOpen) {
      setContactError(null);
      setContactSent(false);
    }
  }

  function handleReportOpenChange(nextOpen: boolean) {
    setReportOpen(nextOpen);
    if (!nextOpen) {
      setReportError(null);
      setReportSent(false);
    }
  }

  function handleContactSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setContactError(null);

    startContactTransition(async () => {
      const result = await contactHostAction(contactMessage);
      if (!result.ok) {
        setContactError(result.error ?? 'Could not send message.');
        return;
      }

      setContactMessage('');
      setContactSent(true);
    });
  }

  function handleReportSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReportError(null);

    startReportTransition(async () => {
      const result = await reportEventAction(reportReason);
      if (!result.ok) {
        setReportError(result.error ?? 'Could not submit report.');
        return;
      }

      setReportReason('');
      setReportSent(true);
    });
  }

  return (
    <div className="mt-5 flex flex-col items-start gap-2 md:gap-1.5">
      <Dialog open={contactOpen} onOpenChange={handleContactOpenChange}>
        <DialogTrigger
          render={
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-md text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 md:min-h-0 md:py-0.5"
            />
          }
        >
          Contact the Host
        </DialogTrigger>

        <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
          <DialogTitle>Contact the Host</DialogTitle>
          <DialogDescription className="mt-1">
            Send a message to the organizers of {eventTitle}.
          </DialogDescription>

          {contactSent ? (
            <div className="mt-4 space-y-4">
              <p
                role="status"
                aria-live="polite"
                className="rounded-xl bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900"
              >
                Your message has been sent to the host.
              </p>
              <div className="flex justify-end">
                <DialogClose render={<Button type="button" />}>Done</DialogClose>
              </div>
            </div>
          ) : (
            <form onSubmit={handleContactSubmit} noValidate className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="contact-host-message"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  Message
                </label>
                <textarea
                  id="contact-host-message"
                  name="message"
                  rows={4}
                  value={contactMessage}
                  onChange={(event) => {
                    setContactMessage(event.target.value);
                    if (contactError) {
                      setContactError(null);
                    }
                  }}
                  placeholder="Ask a question about the event..."
                  aria-invalid={contactError ? true : undefined}
                  aria-describedby={
                    contactError ? 'contact-host-error' : undefined
                  }
                  className="mt-1.5 w-full rounded-xl border border-black/15 bg-white px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none transition-colors placeholder:text-neutral-500 focus:border-neutral-900"
                />
                {contactError ? (
                  <p
                    id="contact-host-error"
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-red-700"
                  >
                    {contactError}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center justify-end gap-2">
                <DialogClose
                  render={
                    <Button type="button" variant="secondary" className="min-h-11 md:min-h-0" />
                  }
                >
                  Cancel
                </DialogClose>
                <Button
                  type="submit"
                  disabled={contactPending}
                  className="min-h-11 md:min-h-0"
                >
                  {contactPending ? 'Sending...' : 'Send Message'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={reportOpen} onOpenChange={handleReportOpenChange}>
        <DialogTrigger
          render={
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-md text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 md:min-h-0 md:py-0.5"
            />
          }
        >
          Report Event
        </DialogTrigger>

        <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
          <DialogTitle>Report Event</DialogTitle>
          <DialogDescription className="mt-1">
            Let us know why you are reporting {eventTitle}.
          </DialogDescription>

          {reportSent ? (
            <div className="mt-4 space-y-4">
              <p
                role="status"
                aria-live="polite"
                className="rounded-xl bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900"
              >
                Thank you. Your report has been submitted.
              </p>
              <div className="flex justify-end">
                <DialogClose render={<Button type="button" />}>Done</DialogClose>
              </div>
            </div>
          ) : (
            <form onSubmit={handleReportSubmit} noValidate className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="report-event-reason"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  Reason
                </label>
                <textarea
                  id="report-event-reason"
                  name="reason"
                  rows={4}
                  value={reportReason}
                  onChange={(event) => {
                    setReportReason(event.target.value);
                    if (reportError) {
                      setReportError(null);
                    }
                  }}
                  placeholder="Describe the issue..."
                  aria-invalid={reportError ? true : undefined}
                  aria-describedby={
                    reportError ? 'report-event-error' : undefined
                  }
                  className="mt-1.5 w-full rounded-xl border border-black/15 bg-white px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none transition-colors placeholder:text-neutral-500 focus:border-neutral-900"
                />
                {reportError ? (
                  <p
                    id="report-event-error"
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-red-700"
                  >
                    {reportError}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center justify-end gap-2">
                <DialogClose
                  render={
                    <Button type="button" variant="secondary" className="min-h-11 md:min-h-0" />
                  }
                >
                  Cancel
                </DialogClose>
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={reportPending}
                  className="min-h-11 md:min-h-0"
                >
                  {reportPending ? 'Submitting...' : 'Submit Report'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
