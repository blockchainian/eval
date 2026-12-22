'use client';

import { useActionState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogDismissButton,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { ErrorMessage, TextArea } from '@/components/ui/text-field';
import { reportEventAction } from '@/features/event-support/actions';
import { cn } from '@/utils/cn';

export function ReportEventDialog({ eventSlug }: { eventSlug: string }) {
  return (
    <Dialog>
      <DialogTrigger className={cn(buttonVariants({ variant: 'ghost' }), '-ml-3.5')}>
        Report Event
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <DialogDismissButton />
        <ReportEventForm eventSlug={eventSlug} />
      </DialogContent>
    </Dialog>
  );
}

function ReportEventForm({ eventSlug }: { eventSlug: string }) {
  const [formState, submitReport, isPending] = useActionState(reportEventAction, {
    status: 'idle',
  });

  if (formState.status === 'success') {
    return (
      <div role="status">
        <DialogTitle className="pr-10">Report Sent</DialogTitle>
        <DialogDescription className="mt-1">Thanks for letting us know.</DialogDescription>
        <DialogClose autoFocus className={cn(buttonVariants(), 'mt-5 w-full')}>
          Done
        </DialogClose>
      </div>
    );
  }

  const hasError = formState.status === 'error';

  return (
    <form action={submitReport} noValidate>
      <DialogTitle className="pr-10">Report Event</DialogTitle>
      <DialogDescription className="mt-1">
        Tell us what is wrong with this event.
      </DialogDescription>

      <input type="hidden" name="eventSlug" value={eventSlug} />

      <div className="mt-4 flex flex-col gap-1.5">
        <label htmlFor="report-reason" className="text-sm font-medium">
          Reason
        </label>
        <TextArea
          id="report-reason"
          name="reason"
          required
          defaultValue={hasError ? formState.submittedText : ''}
          aria-invalid={hasError}
          aria-describedby={hasError ? 'report-reason-error' : undefined}
        />
        {hasError && (
          <ErrorMessage id="report-reason-error">{formState.errorMessage}</ErrorMessage>
        )}
      </div>

      <Button type="submit" variant="destructive" disabled={isPending} className="mt-4 w-full">
        {isPending ? 'Sending…' : 'Send Report'}
      </Button>
    </form>
  );
}
