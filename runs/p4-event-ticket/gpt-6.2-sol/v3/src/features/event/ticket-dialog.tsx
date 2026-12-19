'use client';

import Image from 'next/image';
import { QrCode, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

type TicketPass = Pick<EventTicket, 'qrCodeImageUrl' | 'eventTitle' | 'attendeeName' | 'attendeeEmail'>;

export function TicketDialog({ ticket, wallet = false }: { ticket: TicketPass; wallet?: boolean }) {
  const title = wallet ? 'Apple Wallet' : 'Ticket QR Code';

  return (
    <Dialog>
      <DialogTrigger render={<Button variant="secondary" size="icon" className="action-control" />} aria-label={title}>
        {wallet
          ? <Image src="/images/apple-wallet.svg" alt="" width={20} height={17} />
          : <QrCode size={18} aria-hidden />}
      </DialogTrigger>
      <DialogContent className="ticket-dialog">
        <div className="ticket-dialog-heading">
          <DialogTitle>{title}</DialogTitle>
          <DialogClose render={<Button variant="ghost" size="icon" className="action-control" />} aria-label="Close">
            <X size={19} aria-hidden />
          </DialogClose>
        </div>
        {wallet && <DialogDescription className="mb-3">An Apple Wallet pass is unavailable. You can use this QR code at check-in.</DialogDescription>}
        <div className="ticket-pass">
          <div className="ticket-qr">
            <Image src={ticket.qrCodeImageUrl} alt="Ticket QR code" width={400} height={400} sizes="208px" unoptimized />
          </div>
          <p className="ticket-event-title">{ticket.eventTitle}</p>
          <dl className="ticket-metadata">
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
