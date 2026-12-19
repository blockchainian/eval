import Image from 'next/image';
import { CalendarPlus, ScanQrCode } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { EventRegistration, EventTicket } from '@/types/event';
import { EventAction, Reminder } from './controls';

function TicketPass({ ticket }: { ticket: EventTicket }) {
  return (
    <Dialog>
      <DialogTrigger className="action icon" aria-label="Show ticket QR code">
        <ScanQrCode size={16} />
      </DialogTrigger>
      <DialogContent className="ticket-pass">
        <div className="qr">
          <Image src={ticket.qrCodeImageUrl} alt="Ticket QR code" width={200} height={200} unoptimized />
        </div>
        <DialogTitle>{ticket.eventTitle}</DialogTitle>
        <dl>
          <div><dt>Name</dt><dd>{ticket.attendeeName}</dd></div>
          <div><dt>Email</dt><dd title={ticket.attendeeEmail}>{ticket.attendeeEmail}</dd></div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}

interface RegistrationProps {
  registration: EventRegistration;
  ticket: EventTicket;
  startsIn: string;
}

export function Registration({ registration, ticket, startsIn }: RegistrationProps) {
  if (registration.status === 'cancelled') {
    return (
      <section className="registration">
        <h2>Registration cancelled</h2>
        <EventAction kind="restore" />
      </section>
    );
  }

  const { attendeeEmail, confirmationMessage } = registration;

  return (
    <section className="registration">
      <div className="confirmation">
        <div className="attendee">
          <Image src={registration.attendeeAvatarUrl} alt={registration.attendeeName} width={40} height={40} />
          <span>Starting in <strong>{startsIn}</strong></span>
        </div>
        <h2>You’re In</h2>
        <p>{confirmationMessage.split(attendeeEmail).map((part, index) => (
          <span key={index}>{index > 0 && <strong>{attendeeEmail}</strong>}{part}</span>
        ))}</p>
        <div className="actions">
          <a href="/api/calendar" download className={buttonVariants({ variant: 'secondary', className: 'action' })}>
            <CalendarPlus size={16} />Add to Calendar
          </a>
          {ticket.status === 'valid' && <TicketPass ticket={ticket} />}
          <span className="action icon">
            <Image src="/images/apple-wallet.svg" width={14} height={12} alt="Apple Wallet" />
          </span>
          <EventAction kind="invite" />
        </div>
        <p className="cancel">No longer able to attend? Notify the host by <EventAction kind="cancel" /><span className="period">.</span></p>
      </div>
      <Reminder readiness={registration.readiness} />
    </section>
  );
}
