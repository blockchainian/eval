import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import type { EventRegistration, EventTicket } from '@/types/event';
import { MessageDialog } from './message-dialog';
import { RegistrationControl, ReminderDialog } from './registration-controls';
import { TicketDialog } from './ticket-dialog';

export function RegistrationCard({ registration, ticket, startsIn }: {
  registration: EventRegistration;
  ticket: EventTicket;
  startsIn: string;
}) {
  const going = registration.status === 'going';
  const emailIndex = registration.confirmationMessage.indexOf(registration.attendeeEmail);

  return (
    <section className="registration" aria-labelledby="registration-title">
      <div className="registration-top">
        <Image src={registration.attendeeAvatarUrl} width={40} height={40} className="avatar" alt="" />
        {going && <p className="countdown">Starting in <strong>{startsIn}</strong></p>}
      </div>
      <h2 id="registration-title">{going ? 'You’re In' : 'Registration Cancelled'}</h2>
      {going && (
        <>
          <p className="confirmation">
            {emailIndex < 0 ? registration.confirmationMessage : <>
              {registration.confirmationMessage.slice(0, emailIndex)}
              <strong>{registration.attendeeEmail}</strong>
              {registration.confirmationMessage.slice(emailIndex + registration.attendeeEmail.length)}
            </>}
          </p>
          <div className="registration-actions">
            <a href="/api/calendar" download className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'event-control' })}>
              <CalendarPlus size={15} aria-hidden="true" /> Add to Calendar
            </a>
            {ticket.status === 'valid' && (
              <TicketDialog eventTitle={ticket.eventTitle} attendeeName={ticket.attendeeName}
                attendeeEmail={ticket.attendeeEmail} qrCodeImageUrl={ticket.qrCodeImageUrl} />
            )}
            <MessageDialog kind="invite" />
          </div>
        </>
      )}
      <RegistrationControl status={registration.status} />
      {going && <ReminderDialog title={registration.readiness.title} summary={registration.readiness.summary}
        reminderChannel={registration.readiness.reminderChannel} />}
    </section>
  );
}
