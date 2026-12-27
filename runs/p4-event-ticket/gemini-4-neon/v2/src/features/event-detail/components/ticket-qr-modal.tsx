'use client';

import Image from 'next/image';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

export interface TicketQrModalProps {
  ticket: EventTicket;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TicketQrModal({
  ticket,
  open,
  onOpenChange,
}: TicketQrModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(calc(100vw-2rem),320px)] overflow-hidden rounded-[18px] bg-white p-0 shadow-[0_20px_60px_rgba(0,0,0,0.18)] ring-1 ring-black/[0.06] md:top-[40%]">
        <DialogClose className="sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:top-3 focus-visible:right-3 focus-visible:z-10 focus-visible:rounded-md focus-visible:bg-neutral-900 focus-visible:px-2.5 focus-visible:py-1.5 focus-visible:text-xs focus-visible:font-medium focus-visible:text-white">
          Close ticket pass
        </DialogClose>

        <div className="p-5 pb-4">
          <div className="flex items-center justify-center rounded-xl border border-dashed border-black/15 bg-white p-4">
            <Image
              src={ticket.qrCodeImageUrl}
              alt={`Ticket QR code for ${ticket.eventTitle}`}
              width={190}
              height={190}
              className="size-[190px] object-contain"
            />
          </div>

          <DialogTitle className="mt-4 text-[16px] font-bold tracking-[-0.015em] text-[#131517]">
            {ticket.eventTitle}
          </DialogTitle>

          <DialogDescription className="sr-only">
            Check-in ticket pass for {ticket.attendeeName}. Code:{' '}
            {ticket.checkInCode}.
          </DialogDescription>
        </div>

        <div className="border-t border-dashed border-black/15" />

        <div className="grid grid-cols-2 gap-4 px-5 py-4">
          <div className="min-w-0">
            <span className="block text-[12px] text-[#5c6168]">Name</span>
            <span className="mt-0.5 block truncate text-[14px] font-semibold text-[#131517]">
              {ticket.attendeeName}
            </span>
          </div>

          <div className="min-w-0">
            <span className="block text-[12px] text-[#5c6168]">Email</span>
            <span className="mt-0.5 block truncate text-[14px] font-semibold text-[#131517]">
              {ticket.attendeeEmail}
            </span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
