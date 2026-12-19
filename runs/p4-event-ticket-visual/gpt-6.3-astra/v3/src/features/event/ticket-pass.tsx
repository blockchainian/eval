'use client';

import Image from 'next/image';
import { QrCode } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

type PassProps = Pick<EventTicket, 'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'>;

export function TicketPass({ eventTitle, attendeeName, attendeeEmail, qrCodeImageUrl }: PassProps) {
  return (
    <Dialog>
      <DialogTrigger className="action" aria-label="Show ticket QR code"><QrCode /></DialogTrigger>
      <DialogContent className="pass">
        <div className="code">
          <Image src={qrCodeImageUrl} width={200} height={200} alt="Ticket QR code" unoptimized />
        </div>
        <DialogTitle>{eventTitle}</DialogTitle>
        <dl>
          <div><dt>Name</dt><dd title={attendeeName}>{attendeeName}</dd></div>
          <div><dt>Email</dt><dd title={attendeeEmail}>{attendeeEmail}</dd></div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
