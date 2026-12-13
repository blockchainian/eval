'use client';

import { useState, useTransition } from 'react';
import { CheckCircle2, X } from 'lucide-react';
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

export function EventUtilityLinks() {
  const [contactOpen, setContactOpen] = useState(false);
  const [contactMessage, setContactMessage] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSent, setContactSent] = useState(false);
  const [isSendingContact, startContactTransition] = useTransition();

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportSent, setReportSent] = useState(false);
  const [isSendingReport, startReportTransition] = useTransition();

  function handleContactOpenChange(open: boolean): void {
    setContactOpen(open);
    if (!open) {
      setContactError(null);
      setContactSent(false);
      setContactMessage('');
    }
  }

  function handleReportOpenChange(open: boolean): void {
    setReportOpen(open);
    if (!open) {
      setReportError(null);
      setReportSent(false);
      setReportReason('');
    }
  }

  function submitContactHost(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setContactError(null);

    const trimmed = contactMessage.trim();
    if (!trimmed) {
      setContactError('Please enter a message for the hosts.');
      return;
    }

    startContactTransition(async () => {
      const result = await contactHostAction(trimmed);
      if (!result.ok) {
        setContactError(result.error);
        return;
      }

      setContactSent(true);
      setContactMessage('');
    });
  }

  function submitEventReport(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setReportError(null);

    const trimmed = reportReason.trim();
    if (!trimmed) {
      setReportError('Please tell us why you are reporting this event.');
      return;
    }

    startReportTransition(async () => {
      const result = await reportEventAction(trimmed);
      if (!result.ok) {
        setReportError(result.error);
        return;
      }

      setReportSent(true);
      setReportReason('');
    });
  }

  return (
    <div className="flex flex-col items-start gap-1 border-t border-[rgba(19,21,23,0.08)] pt-4">
      <Dialog open={contactOpen} onOpenChange={handleContactOpenChange}>
        <DialogTrigger
          render={
            <button
              type="button"
              className="inline-flex min-h-11 cursor-pointer items-center text-[13px] font-medium text-[#878c94] transition-colors hover:text-[#131517] focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:outline-none md:min-h-7"
            />
          }
        >
          Contact the Host
        </DialogTrigger>
        <DialogContent>
          <div className="flex items-start justify-between gap-3">
            <div>
              <DialogTitle>Contact the Host</DialogTitle>
              <DialogDescription className="mt-1">
                Send a question to the RubySG Meetups organizers.
              </DialogDescription>
            </div>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Close contact host dialog"
                  className="-mt-1 -mr-1.5"
                />
              }
            >
              <X className="size-4" />
            </DialogClose>
          </div>

          {contactSent ? (
            <div className="mt-4 space-y-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-[rgba(19,21,23,0.08)] bg-[#f8f8fa] p-3.5 text-sm text-[#131517]">
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0 text-[#131517]"
                  strokeWidth={2}
                />
                <p>Your message has been sent to the hosts.</p>
              </div>
              <div className="flex justify-end">
                <DialogClose render={<Button type="button" variant="secondary" />}>
                  Done
                </DialogClose>
              </div>
            </div>
          ) : (
            <form onSubmit={submitContactHost} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="contact-host-message"
                  className="mb-1.5 block text-xs font-medium text-[#5c6168]"
                >
                  Message
                </label>
                <textarea
                  id="contact-host-message"
                  rows={4}
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="Ask about venue access, agenda, or dietary options..."
                  className="w-full resize-none rounded-xl border border-[rgba(19,21,23,0.12)] bg-[#f8f8fa] px-3 py-2.5 text-sm text-[#131517] placeholder:text-[#878c94] outline-none transition-colors focus:border-[#131517]/35 focus:bg-white"
                />
                {contactError ? (
                  <p role="alert" className="mt-1.5 text-xs text-[#d92d20]">
                    {contactError}
                  </p>
                ) : null}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <DialogClose render={<Button type="button" variant="secondary" />}>
                  Cancel
                </DialogClose>
                <Button type="submit" disabled={isSendingContact}>
                  {isSendingContact ? 'Sending...' : 'Send Message'}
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
              className="inline-flex min-h-11 cursor-pointer items-center text-[13px] font-medium text-[#878c94] transition-colors hover:text-[#131517] focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:outline-none md:min-h-7"
            />
          }
        >
          Report Event
        </DialogTrigger>
        <DialogContent>
          <div className="flex items-start justify-between gap-3">
            <div>
              <DialogTitle>Report Event</DialogTitle>
              <DialogDescription className="mt-1">
                Let us know if this event violates community guidelines or contains inaccurate details.
              </DialogDescription>
            </div>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Close report event dialog"
                  className="-mt-1 -mr-1.5"
                />
              }
            >
              <X className="size-4" />
            </DialogClose>
          </div>

          {reportSent ? (
            <div className="mt-4 space-y-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-[rgba(19,21,23,0.08)] bg-[#f8f8fa] p-3.5 text-sm text-[#131517]">
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0 text-[#131517]"
                  strokeWidth={2}
                />
                <p>Thank you. Your report has been submitted for review.</p>
              </div>
              <div className="flex justify-end">
                <DialogClose render={<Button type="button" variant="secondary" />}>
                  Done
                </DialogClose>
              </div>
            </div>
          ) : (
            <form onSubmit={submitEventReport} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="report-event-reason"
                  className="mb-1.5 block text-xs font-medium text-[#5c6168]"
                >
                  Reason
                </label>
                <textarea
                  id="report-event-reason"
                  rows={4}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Describe the issue..."
                  className="w-full resize-none rounded-xl border border-[rgba(19,21,23,0.12)] bg-[#f8f8fa] px-3 py-2.5 text-sm text-[#131517] placeholder:text-[#878c94] outline-none transition-colors focus:border-[#131517]/35 focus:bg-white"
                />
                {reportError ? (
                  <p role="alert" className="mt-1.5 text-xs text-[#d92d20]">
                    {reportError}
                  </p>
                ) : null}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <DialogClose render={<Button type="button" variant="secondary" />}>
                  Cancel
                </DialogClose>
                <Button type="submit" disabled={isSendingReport}>
                  {isSendingReport ? 'Submitting...' : 'Submit Report'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
