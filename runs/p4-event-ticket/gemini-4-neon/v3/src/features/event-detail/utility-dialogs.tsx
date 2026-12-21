'use client';

import { useActionState, useId, useState } from 'react';
import { X } from 'lucide-react';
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
  type FormActionState,
} from '@/features/event-detail/actions';

interface UtilityDialogsProps {
  eventTitle: string;
}

const INITIAL_FORM_STATE: FormActionState = {
  status: 'idle',
};

export function UtilityDialogs({ eventTitle }: UtilityDialogsProps) {
  const [contactOpen, setContactOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const [contactState, contactFormAction, isContactPending] = useActionState(
    contactHostAction,
    INITIAL_FORM_STATE,
  );
  const [reportState, reportFormAction, isReportPending] = useActionState(
    reportEventAction,
    INITIAL_FORM_STATE,
  );

  const contactMessageId = useId();
  const contactErrorId = useId();
  const reportReasonId = useId();
  const reportErrorId = useId();

  return (
    <>
      <div className="flex flex-col items-start gap-1 sm:gap-1.5">
        <button
          type="button"
          onClick={() => setContactOpen(true)}
          className="flex min-h-11 items-center text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:rounded focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:min-h-0"
        >
          Contact the Host
        </button>

        <button
          type="button"
          onClick={() => setReportOpen(true)}
          className="flex min-h-11 items-center text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:rounded focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:min-h-0"
        >
          Report Event
        </button>
      </div>

      <Dialog open={contactOpen} onOpenChange={setContactOpen}>
        <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <DialogTitle>Contact the Host</DialogTitle>
              <DialogDescription className="mt-1">
                Send a message to the organizers of {eventTitle}.
              </DialogDescription>
            </div>
            <DialogClose
              aria-label="Close contact host dialog"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-neutral-100 hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:size-8"
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>

          <form
            action={contactFormAction}
            noValidate
            className="mt-4 space-y-4"
          >
            <div>
              <label
                htmlFor={contactMessageId}
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Message
              </label>
              <textarea
                id={contactMessageId}
                name="message"
                rows={4}
                placeholder="Ask a question about the venue, schedule, or talks..."
                aria-invalid={Boolean(contactState.fieldError)}
                aria-describedby={
                  contactState.fieldError ? contactErrorId : undefined
                }
                className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-neutral-500 focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/15 focus:outline-none"
              />
              {contactState.status === 'error' && contactState.fieldError ? (
                <p
                  id={contactErrorId}
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-red-700"
                >
                  {contactState.fieldError}
                </p>
              ) : null}
            </div>

            {contactState.status === 'success' && contactState.message ? (
              <p
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
              >
                {contactState.message}
              </p>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setContactOpen(false)}
                className="min-h-11 md:min-h-9"
              >
                Close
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
        </DialogContent>
      </Dialog>

      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <DialogTitle>Report Event</DialogTitle>
              <DialogDescription className="mt-1">
                Tell us why you are reporting {eventTitle}.
              </DialogDescription>
            </div>
            <DialogClose
              aria-label="Close report event dialog"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-neutral-100 hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:size-8"
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>

          <form action={reportFormAction} noValidate className="mt-4 space-y-4">
            <div>
              <label
                htmlFor={reportReasonId}
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Reason
              </label>
              <textarea
                id={reportReasonId}
                name="reason"
                rows={4}
                placeholder="Describe the issue with this event..."
                aria-invalid={Boolean(reportState.fieldError)}
                aria-describedby={
                  reportState.fieldError ? reportErrorId : undefined
                }
                className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-neutral-500 focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/15 focus:outline-none"
              />
              {reportState.status === 'error' && reportState.fieldError ? (
                <p
                  id={reportErrorId}
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-red-700"
                >
                  {reportState.fieldError}
                </p>
              ) : null}
            </div>

            {reportState.status === 'success' && reportState.message ? (
              <p
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
              >
                {reportState.message}
              </p>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setReportOpen(false)}
                className="min-h-11 md:min-h-9"
              >
                Close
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
        </DialogContent>
      </Dialog>
    </>
  );
}
