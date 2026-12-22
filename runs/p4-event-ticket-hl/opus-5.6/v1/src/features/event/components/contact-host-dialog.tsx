'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { contactHostAction } from '@/features/event/actions';
import { EventFeedbackForm } from '@/features/event/components/event-feedback-form';

interface ContactHostDialogProps {
  eventSlug: string;
}

export function ContactHostDialog({ eventSlug }: ContactHostDialogProps) {
  return (
    <Dialog>
      <DialogTrigger className="flex h-11 items-center rounded-md text-sm font-medium text-tertiary hover:text-primary lg:h-5">
        Contact the Host
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Contact the Host</DialogTitle>
        <DialogDescription className="mt-1">Have a question about the event? Send the host a message.</DialogDescription>
        <EventFeedbackForm
          eventSlug={eventSlug}
          fieldName="message"
          fieldLabel="Message"
          submitLabel="Send Message"
          successMessage="Your message has been sent."
          submitFeedbackAction={contactHostAction}
        />
      </DialogContent>
    </Dialog>
  );
}
