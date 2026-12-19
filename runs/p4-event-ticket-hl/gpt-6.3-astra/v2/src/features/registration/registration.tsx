import Image from 'next/image';
import { CalendarPlus, ScanQrCode, WalletCards } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { EventRegistration, EventTicket } from '@/types/event';
import { Cancel, Invite, Reminder, Restore } from './controls';

function TicketPass({ ticket }: { ticket: EventTicket }) {
  return (
    <Dialog>
      <DialogTrigger className="tool" aria-label="Show ticket QR code"><ScanQrCode /></DialogTrigger>
      <DialogTrigger className="tool" aria-label="View wallet pass"><WalletCards className="text-amber-800" /></DialogTrigger>
      <DialogContent className="pass">
        <div className="qr">
          <Image src={ticket.qrCodeImageUrl} width={200} height={200} unoptimized alt="Ticket QR code" />
        </div>
        <DialogTitle className="pass-title">{ticket.eventTitle}</DialogTitle>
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
        <Restore />
      </section>
    );
  }

  const { attendeeEmail, attendeeAvatarUrl, confirmationMessage, readiness } = registration;
  const [before, after] = confirmationMessage.split(attendeeEmail);

  return (
    <section className="registration">
      <div className="flex items-start justify-between mb-3">
        <Image src={attendeeAvatarUrl} alt={registration.attendeeName} width={40} height={40} className="rounded-full" />
        <span className="countdown">Starting in <span>{startsIn}</span></span>
      </div>
      <h2>You’re In</h2>
      <p>{before}{after !== undefined && <strong>{attendeeEmail}</strong>}{after}</p>
      <div className="tools">
        <a className="tool" href="/api/calendar" download><CalendarPlus />Add to Calendar</a>
        {ticket.status === 'valid' && <TicketPass ticket={ticket} />}
        <Invite />
      </div>
      <div className="cancel-line">No longer able to attend? Notify the host by <Cancel />.</div>
      <Reminder readiness={readiness} />
    </section>
  );
}
