import Image from 'next/image';
import { CalendarPlus, Check, Clock3, QrCode, X } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { buttonVariants } from '@/components/ui/button';
import type { EventDetail, EventTicket } from '@/types/event';
import { MessageDialog } from './message-dialog';
import { ChangeRegistration, Reminder } from './preferences';

function TicketPass({ ticket }: { ticket: EventTicket }) {
  return (
    <Dialog>
      <DialogTrigger className="control icon" aria-label="Ticket QR Code" title="Ticket QR Code">
        <QrCode size={20} />
      </DialogTrigger>
      <DialogContent className="pass">
        <DialogClose aria-label="Close ticket" className="close"><X size={19} /></DialogClose>
        <div className="qr-frame">
          <Image src={ticket.qrCodeImageUrl} alt="Ticket QR Code" unoptimized width={400} height={400} />
        </div>
        <DialogTitle className="text-center text-lg">{ticket.eventTitle}</DialogTitle>
        <dl className="grid grid-cols-2 gap-4">
          <div className="min-w-0"><dt>Name</dt><dd className="truncate">{ticket.attendeeName}</dd></div>
          <div className="min-w-0"><dt>Email</dt><dd className="truncate" title={ticket.attendeeEmail}>{ticket.attendeeEmail}</dd></div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}

export function Registration({ event, ticket }: { event: EventDetail; ticket: EventTicket }) {
  const { registration, schedule } = event;
  const { attendeeAvatarUrl, attendeeEmail, confirmationMessage, readiness, status } = registration;
  const going = status === 'going';
  const [before, after] = confirmationMessage.split(attendeeEmail);

  return (
    <section className="registration">
      <div className="card-body">
        <div className="flex items-center justify-between">
          <div className="relative">
            <Image className="rounded-full" src={attendeeAvatarUrl} alt={registration.attendeeName} width={44} height={44} />
            {going && <span className="confirmed"><Check size={12} strokeWidth={3.5} /></span>}
          </div>
          <span className="countdown"><Clock3 size={15} />Starting in <b>{schedule.startsInLabel}</b></span>
        </div>
        <h2>{going ? "You're In" : 'Registration Canceled'}</h2>
        {going ? (
          <>
            <p className="confirmation">{before}{after !== undefined && <strong>{attendeeEmail}</strong>}{after}</p>
            <div className="actions">
              <a href="/api/calendar" download className={buttonVariants({className: 'control primary'})}>
                <CalendarPlus size={17} />Add to Calendar
              </a>
              {ticket.status === 'valid' && <TicketPass ticket={ticket} />}
              <button className="control icon" disabled aria-label="Apple Wallet" title="Apple Wallet unavailable">
                <Image src="/images/apple-wallet.svg" width={22} height={19} alt="" />
              </button>
              <MessageDialog kind="invite" />
            </div>
            <div className="cancellation">
              No longer able to attend? Notify the host by <ChangeRegistration going />.
            </div>
          </>
        ) : (
          <>
            <p>Your ticket is no longer valid.</p>
            <ChangeRegistration going={false} />
          </>
        )}
      </div>
      <Reminder readiness={readiness} />
    </section>
  );
}
