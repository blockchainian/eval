'use client';

import { QrCode } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

type TicketDialogProps = {
  ticket: Pick<EventTicket, 'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'>;
};

export function TicketDialog({ ticket }: TicketDialogProps) {
  return (
    <Dialog>
      <DialogTrigger
        aria-label="Ticket QR Code"
        className={buttonVariants({ variant: 'secondary', size: 'icon' })}
      >
        <QrCode className="size-4" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Ticket QR Code</DialogTitle>

        {/* QR code */}
        <div className="mx-auto mt-5 w-fit rounded-2xl border border-dashed border-[rgba(19,21,23,0.14)] bg-white p-5">
          <Image
            src={ticket.qrCodeImageUrl}
            alt={`Ticket QR code for ${ticket.eventTitle}`}
            width={200}
            height={200}
            unoptimized
            className="size-[200px] object-contain"
          />
        </div>
        <p className="mt-4 text-center font-semibold tracking-tight">{ticket.eventTitle}</p>

        {/* Attendee */}
        <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-6 border-t border-dashed border-[rgba(19,21,23,0.14)] pt-4 text-sm">
          <div className="min-w-0">
            <dt className="text-xs text-secondary">Name</dt>
            <dd className="mt-0.5 max-w-32 truncate font-medium">{ticket.attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-secondary">Email</dt>
            <dd className="mt-0.5 truncate font-medium" title={ticket.attendeeEmail}>
              {ticket.attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
