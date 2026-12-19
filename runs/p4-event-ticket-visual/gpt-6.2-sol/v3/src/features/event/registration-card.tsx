import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { EventFormDialog } from '@/features/event/event-form-dialog';
import { CancelRegistration, RestoreRegistration } from '@/features/event/registration-actions';
import { ReminderDialog } from '@/features/event/reminder-dialog';
import { TicketDialog } from '@/features/event/ticket-dialog';
import type { EventRegistration, EventTicket } from '@/types/event';

export function RegistrationCard({ registration, ticket, startsIn }: {
  registration: EventRegistration;
  ticket: EventTicket;
  startsIn: string;
}) {
  const going = registration.status === 'going';
  const { title, summary, reminderChannel } = registration.readiness;

  return (
    <section className="registration-card" aria-labelledby="registration-title">
      <div className="registration-top">
        <Image className="avatar" src={registration.attendeeAvatarUrl} alt="" width={40} height={40} />
        <span className="countdown">Starting in <strong>{startsIn}</strong></span>
      </div>
      <h2 id="registration-title">{going ? "You're In" : 'Registration Cancelled'}</h2>
      {going ? (
        <>
          <p className="registration-message">{registration.confirmationMessage}</p>
          <div className="registration-actions">
            <a href="/api/calendar" download className={`${buttonVariants({ variant: 'secondary' })} soft-control`}>
              <CalendarPlus size={15} />Add to Calendar
            </a>
            {ticket.status === 'valid' && <TicketDialog ticket={{
              eventTitle: ticket.eventTitle,
              attendeeName: ticket.attendeeName,
              attendeeEmail: ticket.attendeeEmail,
              qrCodeImageUrl: ticket.qrCodeImageUrl,
            }} />}
            <span className="soft-control icon-control wallet-mark" aria-hidden="true">
              <Image src="/images/apple-wallet.svg" alt="" width={15} height={13} />
            </span>
            <EventFormDialog kind="invite" />
          </div>
          <p className="cancellation">No longer able to attend? Notify the host by <CancelRegistration /></p>
          <ReminderDialog title={title} summary={summary} reminderChannel={reminderChannel} />
        </>
      ) : <RestoreRegistration />}
    </section>
  );
}
