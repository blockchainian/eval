'use client';

import { X } from 'lucide-react';
import { useState, useTransition, type FormEvent } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  submitEventReport,
  submitHostMessage,
} from '@/features/event-detail/actions';
import { cn } from '@/utils/cn';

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
  const [contactSent, setContactSent] = useState(false);
  const [isContactPending, startContactTransition] = useTransition();

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportSent, setReportSent] = useState(false);
  const [isReportPending, startReportTransition] = useTransition();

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

  function handleContactSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setContactError(null);

    startContactTransition(async () => {
      const result = await submitHostMessage({
        slug: eventSlug,
        message: contactMessage,
      });

      if (!result.ok) {
        setContactError(result.error ?? 'Could not send message.');
        return;
      }

      setContactMessage('');
      setContactSent(true);
    });
  }

  function handleReportSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReportError(null);

    startReportTransition(async () => {
      const result = await submitEventReport({
        slug: eventSlug,
        reason: reportReason,
      });

      if (!result.ok) {
        setReportError(result.error ?? 'Could not submit report.');
        return;
      }

      setReportReason('');
      setReportSent(true);
    });
  }

  return (
    <div className="flex flex-col items-start gap-2 border-t border-[var(--border-subtle)] pt-4">
      <Dialog open={contactOpen} onOpenChange={handleContactOpenChange}>
        <DialogTrigger className="inline-flex min-h-11 items-center text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] md:min-h-6">
          Contact the Host
        </DialogTrigger>

        <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <DialogTitle>Contact the Host</DialogTitle>
              <DialogDescription>
                Send a message to the organizers of {eventTitle}.
              </DialogDescription>
            </div>

            <DialogClose
              aria-label="Close contact dialog"
              className={cn(
                buttonVariants({ variant: 'ghost', size: 'icon' }),
                'size-11 shrink-0 rounded-xl md:size-8 md:rounded-lg',
              )}
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>

          {contactSent ? (
            <div className="mt-4 flex flex-col gap-4">
              <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 text-sm text-[var(--text-primary)]">
                Your message has been sent to the host.
              </p>
              <div className="flex justify-end">
                <Button
                  type="button"
                  onClick={() => handleContactOpenChange(false)}
                  className="min-h-11 md:min-h-9"
                >
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleContactSubmit} className="mt-4 flex flex-col gap-3">
              <label
                htmlFor="host-message-input"
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                Message
              </label>
              <textarea
                id="host-message-input"
                rows={4}
                required
                value={contactMessage}
                onChange={(event) => setContactMessage(event.target.value)}
                placeholder="Ask a question about schedule, accessibility, or check-in..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-900/10"
              />

              {contactError && (
                <p role="alert" className="text-xs text-red-700">
                  {contactError}
                </p>
              )}

              <div className="mt-1 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => handleContactOpenChange(false)}
                  className="min-h-11 md:min-h-9"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isContactPending}
                  className="min-h-11 md:min-h-9"
                >
                  {isContactPending ? 'Sending...' : 'Send Message'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={reportOpen} onOpenChange={handleReportOpenChange}>
        <DialogTrigger className="inline-flex min-h-11 items-center text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] md:min-h-6">
          Report Event
        </DialogTrigger>

        <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <DialogTitle>Report Event</DialogTitle>
              <DialogDescription>
                Let us know if this event violates community guidelines.
              </DialogDescription>
            </div>

            <DialogClose
              aria-label="Close report dialog"
              className={cn(
                buttonVariants({ variant: 'ghost', size: 'icon' }),
                'size-11 shrink-0 rounded-xl md:size-8 md:rounded-lg',
              )}
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>

          {reportSent ? (
            <div className="mt-4 flex flex-col gap-4">
              <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 text-sm text-[var(--text-primary)]">
                Thank you. Your report has been submitted for review.
              </p>
              <div className="flex justify-end">
                <Button
                  type="button"
                  onClick={() => handleReportOpenChange(false)}
                  className="min-h-11 md:min-h-9"
                >
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleReportSubmit} className="mt-4 flex flex-col gap-3">
              <label
                htmlFor="report-reason-input"
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                Reason
              </label>
              <textarea
                id="report-reason-input"
                rows={4}
                required
                value={reportReason}
                onChange={(event) => setReportReason(event.target.value)}
                placeholder="Describe the issue with this event..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-900/10"
              />

              {reportError && (
                <p role="alert" className="text-xs text-red-700">
                  {reportError}
                </p>
              )}

              <div className="mt-1 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => handleReportOpenChange(false)}
                  className="min-h-11 md:min-h-9"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={isReportPending}
                  className="min-h-11 md:min-h-9"
                >
                  {isReportPending ? 'Submitting...' : 'Submit Report'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
