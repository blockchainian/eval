'use client';

import { QrCode } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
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
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            aria-label="Show ticket QR code"
            className="min-h-11 min-w-11 rounded-[10px] bg-[#eeedf1] p-0 text-[#131517] hover:bg-[#e3e2e8] md:size-9 md:min-h-0 md:min-w-0"
          />
        }
      >
        <QrCode className="size-[17px]" aria-hidden="true" />
      </DialogTrigger>

      <Button
        type="button"
        variant="secondary"
        aria-label="Open ticket pass in Apple Wallet"
        onClick={() => setOpen(true)}
        className="min-h-11 min-w-11 rounded-[10px] bg-[#eeedf1] p-0 hover:bg-[#e3e2e8] md:size-9 md:min-h-0 md:min-w-0"
      >
        <Image
          src="/images/apple-wallet.svg"
          alt=""
          width={20}
          height={16}
          className="h-4 w-5"
        />
      </Button>

      <DialogContent className="w-[min(calc(100vw-2rem),21.5rem)] overflow-hidden rounded-[20px] bg-white p-0 shadow-[0_24px_60px_rgba(0,0,0,0.18)] ring-1 ring-black/[0.06]">
        <DialogDescription className="sr-only">
          Ticket pass QR code for {ticket.eventTitle}. Check-in code{' '}
          {ticket.checkInCode}. Press Escape to close.
        </DialogDescription>

        <div className="p-5 pb-4">
          <div className="flex items-center justify-center rounded-[16px] border border-dashed border-black/[0.12] bg-white p-5">
            <Image
              src={ticket.qrCodeImageUrl}
              alt={`Ticket QR code for ${ticket.eventTitle}`}
              width={220}
              height={220}
              className="aspect-square w-full max-w-[220px] object-contain"
            />
          </div>

          <DialogTitle className="mt-4 text-[17px] leading-snug font-bold tracking-[-0.015em] text-[#131517]">
            {ticket.eventTitle}
          </DialogTitle>
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-dashed border-black/[0.12] px-5 py-4">
          <div className="min-w-0">
            <p className="text-[12px] leading-tight text-[#5c6168]">Name</p>
            <p className="mt-0.5 truncate text-[14.5px] font-semibold text-[#131517]">
              {ticket.attendeeName}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[12px] leading-tight text-[#5c6168]">Email</p>
            <p
              title={ticket.attendeeEmail}
              className="mt-0.5 truncate text-[14.5px] font-semibold text-[#131517]"
            >
              {ticket.attendeeEmail}
            </p>
          </div>
        </div>

        <DialogClose className="sr-only">Close ticket pass</DialogClose>
      </DialogContent>
    </Dialog>
  );
}
