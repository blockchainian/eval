'use client';

import { X } from 'lucide-react';
import { useId, useState, useTransition } from 'react';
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

interface HostActionsProps {
  eventTitle: string;
}

export function HostActions({ eventTitle }: HostActionsProps) {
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

  const contactInputId = useId();
  const contactErrorId = useId();
  const reportInputId = useId();
  const reportErrorId = useId();

  function handleContactSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setContactError(null);
    setContactSuccess(null);

    startContactTransition(async () => {
      const result = await contactHostAction(contactMessage);
      if (!result.ok) {
        setContactError(result.error ?? 'Unable to send message.');
        return;
      }

      setContactMessage('');
      setContactSuccess('Your message has been sent to the hosts.');
    });
  }

  function handleReportSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReportError(null);
    setReportSuccess(null);

    startReportTransition(async () => {
      const result = await reportEventAction(reportReason);
      if (!result.ok) {
        setReportError(result.error ?? 'Unable to submit report.');
        return;
      }

      setReportReason('');
      setReportSuccess('Thanks for letting us know. Your report has been received.');
    });
  }

  return (
    <div className="flex flex-col items-start gap-2 pt-2 md:gap-1.5">
      <Dialog
        open={contactOpen}
        onOpenChange={(nextOpen) => {
          setContactOpen(nextOpen);
          if (!nextOpen) {
            setContactError(null);
            setContactSuccess(null);
          }
        }}
      >
        <DialogTrigger
          render={
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-md text-[13px] font-medium text-[#5c6168] transition-colors hover:text-[#131517] md:min-h-0"
            />
          }
        >
          Contact the Host
        </DialogTrigger>
        <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <DialogTitle>Contact the Host</DialogTitle>
              <DialogDescription className="mt-1">
                Send a message to the organizers of {eventTitle}.
              </DialogDescription>
            </div>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  aria-label="Close contact host dialog"
                  className="min-h-11 min-w-11 rounded-lg p-0 text-[#5c6168] md:size-8 md:min-h-0 md:min-w-0"
                />
              }
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>

          <form onSubmit={handleContactSubmit} noValidate className="mt-4 space-y-3">
            <div>
              <label
                htmlFor={contactInputId}
                className="block text-sm font-medium text-[#131517]"
              >
                Message
              </label>
              <textarea
                id={contactInputId}
                name="message"
                rows={4}
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                aria-invalid={contactError ? true : undefined}
                aria-describedby={contactError ? contactErrorId : undefined}
                placeholder="Ask a question about the venue, schedule, or talks..."
                className="mt-1.5 w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-sm text-[#131517] placeholder:text-[#656a72]"
              />
              {contactError ? (
                <p id={contactErrorId} role="alert" className="mt-1.5 text-xs text-red-700">
                  {contactError}
                </p>
              ) : null}
              {contactSuccess ? (
                <p role="status" className="mt-1.5 text-xs font-medium text-emerald-700">
                  {contactSuccess}
                </p>
              ) : null}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <DialogClose
                render={
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-11 md:h-9 md:min-h-0"
                  />
                }
              >
                Close
              </DialogClose>
              <Button
                type="submit"
                disabled={isContactPending}
                className="min-h-11 md:h-9 md:min-h-0"
              >
                {isContactPending ? 'Sending...' : 'Send Message'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={reportOpen}
        onOpenChange={(nextOpen) => {
          setReportOpen(nextOpen);
          if (!nextOpen) {
            setReportError(null);
            setReportSuccess(null);
          }
        }}
      >
        <DialogTrigger
          render={
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-md text-[13px] font-medium text-[#5c6168] transition-colors hover:text-[#131517] md:min-h-0"
            />
          }
        >
          Report Event
        </DialogTrigger>
        <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <DialogTitle>Report Event</DialogTitle>
              <DialogDescription className="mt-1">
                Let our trust and safety team know why you are reporting {eventTitle}.
              </DialogDescription>
            </div>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  aria-label="Close report event dialog"
                  className="min-h-11 min-w-11 rounded-lg p-0 text-[#5c6168] md:size-8 md:min-h-0 md:min-w-0"
                />
              }
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>

          <form onSubmit={handleReportSubmit} noValidate className="mt-4 space-y-3">
            <div>
              <label
                htmlFor={reportInputId}
                className="block text-sm font-medium text-[#131517]"
              >
                Reason
              </label>
              <textarea
                id={reportInputId}
                name="reason"
                rows={4}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                aria-invalid={reportError ? true : undefined}
                aria-describedby={reportError ? reportErrorId : undefined}
                placeholder="Describe the issue with this event listing..."
                className="mt-1.5 w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-sm text-[#131517] placeholder:text-[#656a72]"
              />
              {reportError ? (
                <p id={reportErrorId} role="alert" className="mt-1.5 text-xs text-red-700">
                  {reportError}
                </p>
              ) : null}
              {reportSuccess ? (
                <p role="status" className="mt-1.5 text-xs font-medium text-emerald-700">
                  {reportSuccess}
                </p>
              ) : null}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <DialogClose
                render={
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-11 md:h-9 md:min-h-0"
                  />
                }
              >
                Close
              </DialogClose>
              <Button
                type="submit"
                variant="destructive"
                disabled={isReportPending}
                className="min-h-11 md:h-9 md:min-h-0"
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
