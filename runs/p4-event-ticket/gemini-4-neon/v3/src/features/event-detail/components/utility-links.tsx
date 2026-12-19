'use client';

import { X } from 'lucide-react';
import { useState, useTransition, type FormEvent } from 'react';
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
  eventSlug: string;
  eventTitle: string;
}

export function UtilityLinks({ eventSlug, eventTitle }: UtilityLinksProps) {
  const [contactOpen, setContactOpen] = useState(false);
  const [contactMessage, setContactMessage] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSuccess, setContactSuccess] = useState(false);
  const [isContactPending, startContactTransition] = useTransition();

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportSuccess, setReportSuccess] = useState(false);
  const [isReportPending, startReportTransition] = useTransition();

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

  function handleContactSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setContactError(null);
    setContactSuccess(false);

    startContactTransition(async () => {
      const result = await contactHostAction({
        slug: eventSlug,
        message: contactMessage,
      });

      if (!result.ok) {
        setContactError(result.error);
        return;
      }

      setContactMessage('');
      setContactSuccess(true);
    });
  }

  function handleReportSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReportError(null);
    setReportSuccess(false);

    startReportTransition(async () => {
      const result = await reportEventAction({
        slug: eventSlug,
        reason: reportReason,
      });

      if (!result.ok) {
        setReportError(result.error);
        return;
      }

      setReportReason('');
      setReportSuccess(true);
    });
  }

  return (
    <div className="flex flex-col items-start gap-2 border-t border-[var(--border-subtle)] pt-4 md:gap-1.5">
      <Dialog open={contactOpen} onOpenChange={handleContactOpenChange}>
        <DialogTrigger
          render={
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-md px-1 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:min-h-0 md:px-0 md:py-0.5"
            />
          }
        >
          Contact the Host
        </DialogTrigger>

        <DialogContent className="w-[min(calc(100vw-2rem),25rem)] p-5">
          <div className="flex items-center justify-between gap-2">
            <DialogTitle>Contact the Host</DialogTitle>
            <DialogClose
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-11 rounded-full md:size-8"
                  aria-label="Close contact host dialog"
                />
              }
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>
          <DialogDescription className="mt-1">
            Send a question to the hosts of {eventTitle}.
          </DialogDescription>

          <form onSubmit={handleContactSubmit} className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="contact-host-message"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Message
              </label>
              <textarea
                id="contact-host-message"
                rows={4}
                required
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder="Ask about venue access, schedule, or accessibility..."
                className="mt-1.5 w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)] focus:border-neutral-400 focus:bg-white"
              />
            </div>

            {contactError ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {contactError}
              </p>
            ) : null}

            {contactSuccess ? (
              <p
                role="status"
                className="text-xs font-medium text-emerald-700"
              >
                Message sent to the event hosts.
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-1">
              <DialogClose
                render={
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-11 md:min-h-0"
                  />
                }
              >
                Close
              </DialogClose>
              <Button
                type="submit"
                disabled={isContactPending}
                className="min-h-11 md:min-h-0"
              >
                {isContactPending ? 'Sending...' : 'Send Message'}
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
              className="inline-flex min-h-11 items-center rounded-md px-1 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:min-h-0 md:px-0 md:py-0.5"
            />
          }
        >
          Report Event
        </DialogTrigger>

        <DialogContent className="w-[min(calc(100vw-2rem),25rem)] p-5">
          <div className="flex items-center justify-between gap-2">
            <DialogTitle>Report Event</DialogTitle>
            <DialogClose
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-11 rounded-full md:size-8"
                  aria-label="Close report event dialog"
                />
              }
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>
          <DialogDescription className="mt-1">
            Let our trust and safety team know what looks wrong with this event.
          </DialogDescription>

          <form onSubmit={handleReportSubmit} className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="report-event-reason"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Reason
              </label>
              <textarea
                id="report-event-reason"
                rows={4}
                required
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Describe the issue with this event listing..."
                className="mt-1.5 w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)] focus:border-neutral-400 focus:bg-white"
              />
            </div>

            {reportError ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {reportError}
              </p>
            ) : null}

            {reportSuccess ? (
              <p
                role="status"
                className="text-xs font-medium text-emerald-700"
              >
                Report submitted. Thank you for letting us know.
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-1">
              <DialogClose
                render={
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-11 md:min-h-0"
                  />
                }
              >
                Close
              </DialogClose>
              <Button
                type="submit"
                variant="destructive"
                disabled={isReportPending}
                className="min-h-11 md:min-h-0"
              >
                {isReportPending ? 'Submitting...' : 'Submit Report'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
