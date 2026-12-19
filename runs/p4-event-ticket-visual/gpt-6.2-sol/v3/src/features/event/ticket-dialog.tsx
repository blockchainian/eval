'use client';

import Image from 'next/image';
import { ScanQrCode } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

type TicketPass = Pick<EventTicket, 'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'>;

export function TicketDialog({ ticket }: { ticket: TicketPass }) {
  return (
    <Dialog>
      <DialogTrigger className="soft-control icon-control" aria-label="View ticket QR code">
        <ScanQrCode size={15} />
      </DialogTrigger>
      <DialogContent className="ticket-dialog" backdropClassName="ticket-backdrop">
        <DialogTitle className="sr-only">Ticket QR Code</DialogTitle>
        <DialogClose className="ticket-dismiss" aria-label="Close ticket">Close</DialogClose>
        <div className="ticket-body">
          <div className="ticket-qr">
            <Image src={ticket.qrCodeImageUrl} alt="Ticket QR code" width={200} height={200} />
          </div>
          <h2>{ticket.eventTitle}</h2>
        </div>
        <dl className="ticket-attendee">
          <div><dt>Name</dt><dd>{ticket.attendeeName}</dd></div>
          <div><dt>Email</dt><dd title={ticket.attendeeEmail}>{ticket.attendeeEmail}</dd></div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
