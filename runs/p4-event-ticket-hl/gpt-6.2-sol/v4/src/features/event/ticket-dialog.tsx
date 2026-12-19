'use client';

import Image from 'next/image';
import { ScanQrCode, X } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

export function TicketDialog({ eventTitle, attendeeName, attendeeEmail, qrCodeImageUrl }: Pick<EventTicket, 'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'>) {
  const control = buttonVariants({ variant: 'secondary', size: 'icon', className: 'event-control' });

  return (
    <Dialog>
      <DialogTrigger className={control} aria-label="Show Ticket QR Code">
        <ScanQrCode size={16} aria-hidden="true" />
      </DialogTrigger>
      <DialogTrigger className={control} aria-label="Open Ticket Pass">
        <Image src="/images/apple-wallet.svg" width={15} height={15} alt="" />
      </DialogTrigger>
      <DialogContent className="ticket-popup" aria-label="Ticket QR Code">
        <DialogClose aria-label="Close ticket" className="ticket-close">
          <X size={18} aria-hidden="true" />
        </DialogClose>
        <div className="ticket-top">
          <div className="ticket-qr">
            <Image src={qrCodeImageUrl} width={200} height={200} alt="Ticket QR Code" unoptimized />
          </div>
          <DialogTitle className="ticket-title">{eventTitle}</DialogTitle>
        </div>
        <dl className="ticket-attendee">
          <div><dt>Name</dt><dd>{attendeeName}</dd></div>
          <div><dt>Email</dt><dd title={attendeeEmail}>{attendeeEmail}</dd></div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
