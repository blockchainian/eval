'use client';

import { QrCode, X } from 'lucide-react';
import Image from 'next/image';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

type TicketDetails = Pick<
  EventTicket,
  'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'
>;

export function TicketPass({ ticket }: { ticket: TicketDetails }) {
  return (
    <Dialog>
      <DialogTrigger className="control icon" aria-label="Ticket QR Code">
        <QrCode aria-hidden size={19} />
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl pt-12">
        <DialogClose
          aria-label="Close ticket"
          className="absolute top-1 right-1 grid size-11 place-items-center rounded-full text-neutral-600 transition-colors hover:bg-neutral-100 active:bg-neutral-200"
        >
          <X aria-hidden size={19} />
        </DialogClose>
        <div className="mx-auto max-w-72 rounded-2xl border border-dashed border-[rgba(19,21,23,0.14)] p-6">
          <Image
            src={ticket.qrCodeImageUrl}
            width={400}
            height={400}
            unoptimized
            alt="Ticket QR code"
            className="h-auto w-full [image-rendering:pixelated]"
          />
        </div>
        <DialogTitle className="my-5 text-center">
          <span className="sr-only">Ticket QR Code for </span>
          <span>{ticket.eventTitle}</span>
        </DialogTitle>
        <dl className="grid grid-cols-2 gap-4 border-t border-dashed border-black/15 pt-4 text-sm">
          <div className="min-w-0">
            <dt className="mb-1 text-xs text-neutral-600">Name</dt>
            <dd className="wrap-anywhere font-medium">{ticket.attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="mb-1 text-xs text-neutral-600">Email</dt>
            <dd className="truncate font-medium" title={ticket.attendeeEmail}>
              {ticket.attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
