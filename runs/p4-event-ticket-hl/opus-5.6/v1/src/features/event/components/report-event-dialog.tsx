'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { reportEventAction } from '@/features/event/actions';
import { EventFeedbackForm } from '@/features/event/components/event-feedback-form';

interface ReportEventDialogProps {
  eventSlug: string;
}

export function ReportEventDialog({ eventSlug }: ReportEventDialogProps) {
  return (
    <Dialog>
      <DialogTrigger className="flex h-11 items-center rounded-md text-sm font-medium text-tertiary hover:text-primary lg:h-5">
        Report Event
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Report Event</DialogTitle>
        <DialogDescription className="mt-1">Tell us what is wrong with this event.</DialogDescription>
        <EventFeedbackForm
          eventSlug={eventSlug}
          fieldName="reason"
          fieldLabel="Reason"
          submitLabel="Send Report"
          successMessage="Thanks. Your report has been submitted."
          submitFeedbackAction={reportEventAction}
        />
      </DialogContent>
    </Dialog>
  );
}
