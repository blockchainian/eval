'use client';

import Image from 'next/image';
import { QrCode } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { DialogHeading } from '@/components/ui/dialog-heading';
import type { EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

type TicketPass = Pick<EventTicket, 'qrCodeImageUrl' | 'eventTitle' | 'attendeeName' | 'attendeeEmail'>;

export function TicketDialog({ ticket, wallet = false }: { ticket: TicketPass; wallet?: boolean }) {
  const title = wallet ? 'Apple Wallet' : 'Ticket QR Code';

  return (
    <Dialog>
      <DialogTrigger
        className={cn(buttonVariants({ variant: 'secondary', size: 'icon' }), 'registration-control ticket-control')}
        aria-label={title}
        title={title}
      >
        {wallet
          ? <Image src="/images/apple-wallet.svg" alt="" width={22} height={18} unoptimized />
          : <QrCode size={18} aria-hidden="true" />}
      </DialogTrigger>
      <DialogContent>
        <DialogHeading
          title={title}
          description={wallet ? 'A Wallet pass isn’t available for this event. You can check in with the QR code below.' : undefined}
        />
        <div className="ticket-pass">
          <div className="ticket-qr">
            <Image src={ticket.qrCodeImageUrl} alt="Ticket check-in QR code" width={200} height={200} unoptimized />
          </div>
          <p className="ticket-event-title">{ticket.eventTitle}</p>
          <dl className="ticket-meta">
            <div className="min-w-0">
              <dt>Name</dt>
              <dd className="truncate" title={ticket.attendeeName}>{ticket.attendeeName}</dd>
            </div>
            <div className="min-w-0">
              <dt>Email</dt>
              <dd className="truncate" title={ticket.attendeeEmail}>{ticket.attendeeEmail}</dd>
            </div>
          </dl>
        </div>
      </DialogContent>
    </Dialog>
  );
}
