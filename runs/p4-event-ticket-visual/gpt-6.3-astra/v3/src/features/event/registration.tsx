import Image from 'next/image';
import { CalendarPlus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import type { EventRegistration, EventTicket } from '@/types/event';
import { Cancel, Invite, Reminder, Restore } from './controls';
import { TicketPass } from './ticket-pass';

interface RegistrationProps {
  registration: EventRegistration;
  ticket: EventTicket;
  countdown: string;
}

export function Registration({ registration, ticket, countdown }: RegistrationProps) {
  if (registration.status === 'cancelled') {
    return (
      <section className="registration">
        <h2>Registration Cancelled</h2>
        <Restore />
      </section>
    );
  }

  const { attendeeAvatarUrl, attendeeName, confirmationMessage, attendeeEmail, readiness } = registration;
  const [before, after] = confirmationMessage.split(attendeeEmail);

  return (
    <section className="registration">
      <div className="flex items-start justify-between">
        <Image src={attendeeAvatarUrl} alt={attendeeName} width={40} height={40} unoptimized />
        <span className="countdown">Starting in <b>{countdown}</b></span>
      </div>
      <h2>You’re In</h2>
      <p className="confirmation">{before}{after !== undefined && <b>{attendeeEmail}</b>}{after}</p>
      <div className="actions">
        <a className={buttonVariants({ variant: 'secondary', className: 'action' })} href="/api/calendar" download>
          <CalendarPlus size={15} />Add to Calendar
        </a>
        <TicketPass eventTitle={ticket.eventTitle} attendeeName={ticket.attendeeName}
          attendeeEmail={ticket.attendeeEmail} qrCodeImageUrl={ticket.qrCodeImageUrl} />
        <span className="action wallet"><Image src="/images/apple-wallet.svg" alt="Apple Wallet" width={15} height={13} /></span>
        <Invite />
      </div>
      <p className="notice">No longer able to attend? Notify the host by <Cancel />.</p>
      <Reminder readiness={readiness} />
    </section>
  );
}
