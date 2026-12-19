import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import {
  CancelRegistrationDialog,
  EventMessageDialog,
  ReminderDialog,
  RestoreRegistrationButton,
} from '@/features/event/registration-dialogs';
import { TicketDialog } from '@/features/event/ticket-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

type RegistrationCardProps = {
  registration: EventRegistration;
  ticket: EventTicket;
  startsIn: string;
};

export function RegistrationCard({ registration, ticket, startsIn }: RegistrationCardProps) {
  const going = registration.status === 'going';
  const { attendeeAvatarUrl, attendeeEmail, confirmationMessage, readiness } = registration;
  const emailPosition = confirmationMessage.indexOf(attendeeEmail);
  const pass = {
    eventTitle: ticket.eventTitle,
    attendeeName: ticket.attendeeName,
    attendeeEmail: ticket.attendeeEmail,
    qrCodeImageUrl: ticket.qrCodeImageUrl,
  };

  return (
    <section className="registration-card" id="registration" aria-labelledby="registration-heading">
      <div className="registration-top">
        <Image className="avatar" src={attendeeAvatarUrl} alt="" width={40} height={40} />
        {startsIn && <p className="countdown">Starting in <strong>{startsIn}</strong></p>}
      </div>
      <h2 id="registration-heading">{going ? 'You’re In' : 'Registration Cancelled'}</h2>
      {going ? (
        <>
          <p className="confirmation">
            {emailPosition < 0 ? confirmationMessage : (
              <>
                {confirmationMessage.slice(0, emailPosition)}
                <strong>{attendeeEmail}</strong>
                {confirmationMessage.slice(emailPosition + attendeeEmail.length)}
              </>
            )}
          </p>
          <div className="registration-actions">
            <a href="/api/calendar" download className={cn(buttonVariants({ variant: 'secondary' }), 'event-action')}>
              <CalendarPlus size={16} /> Add to Calendar
            </a>
            {ticket.status === 'valid' && (
              <>
                <TicketDialog ticket={pass} className="event-action icon-action" />
                <TicketDialog ticket={pass} wallet className="event-action icon-action" />
              </>
            )}
            <EventMessageDialog kind="invite" className="event-action invite-action" />
          </div>
          <p className="cancel-copy">No longer able to attend? Notify the host by <CancelRegistrationDialog className="cancel-trigger" />.</p>
          <ReminderDialog readiness={{ title: readiness.title, summary: readiness.summary, reminderChannel: readiness.reminderChannel }} className="readiness-trigger" />
        </>
      ) : (
        <div className="registration-actions">
          <RestoreRegistrationButton />
        </div>
      )}
    </section>
  );
}
