'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  contactHostAction,
  reportEventAction,
} from '@/features/event-detail/actions';

export function CommunityActions() {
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

  function handleContactSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setContactError(null);
    setContactSuccess(null);

    startContactTransition(async () => {
      const result = await contactHostAction(contactMessage);
      if (!result.ok) {
        setContactError(result.error ?? 'Failed to send message.');
        return;
      }

      setContactMessage('');
      setContactSuccess('Your message has been sent to the host.');
    });
  }

  function handleReportSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReportError(null);
    setReportSuccess(null);

    startReportTransition(async () => {
      const result = await reportEventAction(reportReason);
      if (!result.ok) {
        setReportError(result.error ?? 'Failed to submit report.');
        return;
      }

      setReportReason('');
      setReportSuccess('Thank you. Your report has been submitted.');
    });
  }

  return (
    <div className="mt-6 flex flex-col items-start gap-2 md:gap-1.5">
      <button
        type="button"
        onClick={() => {
          setContactError(null);
          setContactSuccess(null);
          setContactOpen(true);
        }}
        className="inline-flex min-h-11 items-center text-[13px] font-medium text-[#686d75] transition-colors hover:text-[#131517] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 md:min-h-0"
      >
        Contact the Host
      </button>

      <button
        type="button"
        onClick={() => {
          setReportError(null);
          setReportSuccess(null);
          setReportOpen(true);
        }}
        className="inline-flex min-h-11 items-center text-[13px] font-medium text-[#686d75] transition-colors hover:text-[#131517] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 md:min-h-0"
      >
        Report Event
      </button>

      <Dialog open={contactOpen} onOpenChange={setContactOpen}>
        <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
          <DialogTitle>Contact the Host</DialogTitle>
          <DialogDescription className="mt-1">
            Send a question or note to the organizers of this event.
          </DialogDescription>

          <form onSubmit={handleContactSubmit} noValidate className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="contact-host-message"
                className="block text-xs font-medium text-[#3b3f45]"
              >
                Message
              </label>
              <textarea
                id="contact-host-message"
                name="message"
                rows={4}
                value={contactMessage}
                onChange={(event) => setContactMessage(event.target.value)}
                placeholder="Ask about accessibility, agenda, or check-in..."
                className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-[#131517] placeholder:text-[#686d75] focus:border-neutral-900 focus:outline-none"
              />
            </div>

            {contactError ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {contactError}
              </p>
            ) : null}

            {contactSuccess ? (
              <p role="status" className="text-xs font-medium text-emerald-700">
                {contactSuccess}
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-1">
              <DialogClose
                render={
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-11 md:min-h-9"
                  />
                }
              >
                Close
              </DialogClose>

              <Button
                type="submit"
                disabled={isContactPending}
                className="min-h-11 md:min-h-9"
              >
                {isContactPending ? 'Sending...' : 'Send Message'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
          <DialogTitle>Report Event</DialogTitle>
          <DialogDescription className="mt-1">
            Tell us why this event should be reviewed by our team.
          </DialogDescription>

          <form onSubmit={handleReportSubmit} noValidate className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="report-event-reason"
                className="block text-xs font-medium text-[#3b3f45]"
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
                className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-[#131517] placeholder:text-[#686d75] focus:border-neutral-900 focus:outline-none"
              />
            </div>

            {reportError ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {reportError}
              </p>
            ) : null}

            {reportSuccess ? (
              <p role="status" className="text-xs font-medium text-emerald-700">
                {reportSuccess}
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-1">
              <DialogClose
                render={
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-11 md:min-h-9"
                  />
                }
              >
                Close
              </DialogClose>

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
        </DialogContent>
      </Dialog>
    </div>
  );
}
