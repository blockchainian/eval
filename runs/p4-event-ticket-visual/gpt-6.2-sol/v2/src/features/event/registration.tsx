import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { MessageDialog } from '@/features/event/message-dialog';
import { RegistrationStatus } from '@/features/event/registration-status';
import { ReminderDialog } from '@/features/event/reminder-dialog';
import { TicketDialog } from '@/features/event/ticket-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';

export function Registration({ registration, startsIn, ticket }: {
  registration: EventRegistration;
  startsIn: string;
  ticket: EventTicket;
}) {
  const cancelled = registration.status === 'cancelled';
  const { title, summary, reminderChannel } = registration.readiness;

  return (
    <section className="registration" aria-labelledby="registration-heading">
      <div className="registration-top">
        <Image className="avatar" src={registration.attendeeAvatarUrl} alt="" width={40} height={40} />
        {!cancelled && <span className="countdown">Starting in <strong>{startsIn}</strong></span>}
      </div>
      <h2 id="registration-heading">{cancelled ? 'Registration Cancelled' : 'You’re In'}</h2>
      {cancelled ? (
        <RegistrationStatus cancelled />
      ) : (
        <>
          <p className="confirmation">{registration.confirmationMessage}</p>
          <div className="registration-actions">
            <a href="/api/calendar" download className={buttonVariants({ variant: 'secondary', className: 'registration-action' })}>
              <CalendarPlus size={16} /> Add to Calendar
            </a>
            {ticket.status === 'valid' && (
              <TicketDialog title={ticket.eventTitle} name={ticket.attendeeName} email={ticket.attendeeEmail} imageUrl={ticket.qrCodeImageUrl} />
            )}
            <MessageDialog kind="invite" />
          </div>
          <div className="cancellation">No longer able to attend? Notify the host by <RegistrationStatus cancelled={false} />.</div>
          <ReminderDialog readiness={{ title, summary, reminderChannel }} />
        </>
      )}
    </section>
  );
}
