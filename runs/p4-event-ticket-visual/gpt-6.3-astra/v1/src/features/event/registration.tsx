import Image from 'next/image';
import { CalendarPlus, Forward, ScanQrCode } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { EventRegistration, EventTicket } from '@/types/event';
import { ChangeRegistration, Reminder } from './preferences';
import { MessageDialog } from './message-dialog';

function TicketPass({ ticket }: { ticket: EventTicket }) {
  return (
    <Dialog>
      <DialogTrigger className="control icon" aria-label="Show ticket QR code"><ScanQrCode /></DialogTrigger>
      <DialogTrigger className="control icon" aria-label="View pass">
        <Image src="/images/apple-wallet.svg" width={15} height={13} alt="" />
      </DialogTrigger>
      <DialogContent className="pass">
        <div className="qr">
          <Image width={200} height={200} src={ticket.qrCodeImageUrl} alt="Ticket QR code" unoptimized loading="eager" />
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

interface Props {
  registration: EventRegistration;
  startsIn: string;
  ticket: EventTicket;
}

export function Registration({ registration, startsIn, ticket }: Props) {
  const cancelled = registration.status === 'cancelled';
  const { attendeeEmail, confirmationMessage } = registration;
  const [before, after] = confirmationMessage.split(attendeeEmail);

  return (
    <section className="registration">
      <div className="countdown">
        <Image src={registration.attendeeAvatarUrl} width={40} height={40} alt={registration.attendeeName} unoptimized />
        <span>Starting in <b>{startsIn}</b></span>
      </div>
      <h2>{cancelled ? 'Registration cancelled' : 'You’re In'}</h2>
      {!cancelled && (
        <>
          <p>{before}{after !== undefined && <><b>{attendeeEmail}</b>{after}</>}</p>
          <div className="actions">
            <a className={buttonVariants({ variant: 'secondary', className: 'control' })} href="/api/calendar" download>
              <CalendarPlus />Add to Calendar
            </a>
            {ticket.status === 'valid' && <TicketPass ticket={ticket} />}
            <MessageDialog kind="invite" className="control invite"><Forward />Invite a Friend</MessageDialog>
          </div>
        </>
      )}
      <ChangeRegistration cancelled={cancelled} />
      {!cancelled && <Reminder readiness={registration.readiness} />}
    </section>
  );
}
