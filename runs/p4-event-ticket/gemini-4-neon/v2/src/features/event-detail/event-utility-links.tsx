'use client';

import { useState, useTransition } from 'react';
import { X } from 'lucide-react';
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

interface EventUtilityLinksProps {
  eventSlug: string;
  eventTitle: string;
}

export function EventUtilityLinks({
  eventSlug,
  eventTitle,
}: EventUtilityLinksProps) {
  const [contactOpen, setContactOpen] = useState(false);
  const [contactMessage, setContactMessage] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSuccess, setContactSuccess] = useState<string | null>(null);
  const [isContactPending, startContactTransition] = useTransition();

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportSuccess, setReportSuccess] = useState<string | null>(null);
  const [isReportPending, startReportTransition] = useTransition();

  function handleContactOpenChange(nextOpen: boolean) {
    setContactOpen(nextOpen);
    if (!nextOpen) {
      setContactError(null);
      setContactSuccess(null);
    }
  }

  function handleReportOpenChange(nextOpen: boolean) {
    setReportOpen(nextOpen);
    if (!nextOpen) {
      setReportError(null);
      setReportSuccess(null);
    }
  }

  function handleContactSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setContactError(null);
    setContactSuccess(null);

    startContactTransition(async () => {
      const result = await contactHostAction({
        slug: eventSlug,
        message: contactMessage,
      });

      if (!result.ok) {
        setContactError(result.error);
        return;
      }

      setContactSuccess('Your message has been sent to the host.');
      setContactMessage('');
    });
  }

  function handleReportSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReportError(null);
    setReportSuccess(null);

    startReportTransition(async () => {
      const result = await reportEventAction({
        slug: eventSlug,
        reason: reportReason,
      });

      if (!result.ok) {
        setReportError(result.error);
        return;
      }

      setReportSuccess('Thank you. Your report has been submitted.');
      setReportReason('');
    });
  }

  return (
    <div className="flex flex-col items-start gap-2 border-t border-[var(--border-subtle)] pt-4 md:gap-1.5">
      <Dialog open={contactOpen} onOpenChange={handleContactOpenChange}>
        <DialogTrigger
          render={
            <button
              type="button"
              className="inline-flex min-h-11 cursor-pointer items-center rounded-md text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:min-h-7"
            />
          }
        >
          Contact the Host
        </DialogTrigger>

        <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <DialogTitle>Contact the Host</DialogTitle>
              <DialogDescription className="mt-1">
                Send a question to the hosts of {eventTitle}.
              </DialogDescription>
            </div>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Close contact host dialog"
                  className="size-8 shrink-0"
                />
              }
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>

          <form
            onSubmit={handleContactSubmit}
            noValidate
            className="mt-4 space-y-3"
          >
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
                value={contactMessage}
                onChange={(event) => setContactMessage(event.target.value)}
                placeholder="Ask about venue access, schedule, or dietary notes..."
                aria-invalid={contactError ? 'true' : undefined}
                className="mt-1.5 w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-neutral-500 focus:border-neutral-400 focus:ring-2 focus:ring-neutral-900/10 focus:outline-none"
              />
            </div>

            {contactError && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {contactError}
              </p>
            )}

            {contactSuccess && (
              <p role="status" className="text-xs font-medium text-emerald-700">
                {contactSuccess}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <DialogClose
                render={<Button type="button" variant="ghost" size="sm" />}
              >
                Close
              </DialogClose>
              <Button type="submit" size="sm" disabled={isContactPending}>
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
              className="inline-flex min-h-11 cursor-pointer items-center rounded-md text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:min-h-7"
            />
          }
        >
          Report Event
        </DialogTrigger>

        <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <DialogTitle>Report Event</DialogTitle>
              <DialogDescription className="mt-1">
                Let us know what looks wrong or unsafe about {eventTitle}.
              </DialogDescription>
            </div>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Close report event dialog"
                  className="size-8 shrink-0"
                />
              }
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>

          <form
            onSubmit={handleReportSubmit}
            noValidate
            className="mt-4 space-y-3"
          >
            <div>
              <label
                htmlFor="report-event-reason"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Reason
              </label>
              <textarea
                id="report-event-reason"
                name="reason"
                rows={4}
                value={reportReason}
                onChange={(event) => setReportReason(event.target.value)}
                placeholder="Describe the issue with this event listing..."
                aria-invalid={reportError ? 'true' : undefined}
                className="mt-1.5 w-full resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-neutral-500 focus:border-neutral-400 focus:ring-2 focus:ring-neutral-900/10 focus:outline-none"
              />
            </div>

            {reportError && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {reportError}
              </p>
            )}

            {reportSuccess && (
              <p role="status" className="text-xs font-medium text-emerald-700">
                {reportSuccess}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <DialogClose
                render={<Button type="button" variant="ghost" size="sm" />}
              >
                Close
              </DialogClose>
              <Button
                type="submit"
                variant="destructive"
                size="sm"
                disabled={isReportPending}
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
