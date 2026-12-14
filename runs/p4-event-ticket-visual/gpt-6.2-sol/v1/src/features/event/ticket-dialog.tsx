'use client';

import Image from 'next/image';
import { ScanQrCode, X } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

export function TicketDialog({
  eventTitle, attendeeName, attendeeEmail, qrCodeImageUrl,
}: Pick<EventTicket, 'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'>) {
  return (
    <Dialog>
      <DialogTrigger className="event-control icon-control" aria-label="Show ticket QR code">
        <ScanQrCode aria-hidden />
      </DialogTrigger>
      <DialogContent className="ticket-dialog" initialFocus={false}>
        <DialogClose className="ticket-close" aria-label="Close ticket"><X size={18} aria-hidden /></DialogClose>
        <div className="ticket-body">
          <div className="ticket-code">
            <Image src={qrCodeImageUrl} alt="Ticket check-in QR code" width={200} height={200} unoptimized />
          </div>
          <DialogTitle className="ticket-title">{eventTitle}</DialogTitle>
        </div>
        <dl className="ticket-details">
          <div><dt>Name</dt><dd>{attendeeName}</dd></div>
          <div><dt>Email</dt><dd title={attendeeEmail}>{attendeeEmail}</dd></div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
