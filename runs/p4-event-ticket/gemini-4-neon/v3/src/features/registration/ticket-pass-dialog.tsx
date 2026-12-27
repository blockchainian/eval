'use client';

import Image from 'next/image';
import { QrCode } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

interface TicketPassDialogProps {
  ticket: EventTicket;
}

export function TicketPassDialog({ ticket }: TicketPassDialogProps) {
  return (
    <Dialog>
      <DialogTrigger
        type="button"
        aria-label="View ticket QR code"
        className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg bg-[#eeedf1] text-[#3d4147] transition-colors hover:bg-[#e5e4e9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#131517]/25 max-md:min-h-[44px] max-md:min-w-[44px] motion-reduce:transition-none"
      >
        <QrCode className="size-4" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),310px)] rounded-[20px] bg-white p-4 shadow-[0_20px_50px_rgba(19,21,23,0.18)] ring-1 ring-black/5 md:top-[38%]">
        <div className="flex items-center justify-center rounded-2xl border border-dashed border-neutral-200 p-5">
          <Image
            src={ticket.qrCodeImageUrl}
            alt={`Ticket QR code for ${ticket.eventTitle}`}
            width={200}
            height={200}
            priority
            className="h-[200px] w-[200px] object-contain"
          />
        </div>

        <DialogTitle className="mt-4 px-1 text-[17px] font-semibold tracking-[-0.015em] text-[#131517]">
          {ticket.eventTitle}
        </DialogTitle>

        <DialogDescription className="sr-only">
          Present this QR code ticket at check-in for {ticket.eventTitle}.
          Check-in code: {ticket.checkInCode}.
        </DialogDescription>

        <div
          className="my-3.5 border-t border-dashed border-neutral-200"
          aria-hidden="true"
        />

        <div className="grid grid-cols-2 gap-3 px-1 pb-1">
          <div className="min-w-0">
            <p className="text-[12px] text-[#5c6168]">Name</p>
            <p className="mt-0.5 truncate text-[14px] font-medium text-[#131517]">
              {ticket.attendeeName}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-[12px] text-[#5c6168]">Email</p>
            <p
              className="mt-0.5 truncate text-[14px] font-medium text-[#131517]"
              title={ticket.attendeeEmail}
            >
              {ticket.attendeeEmail}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
