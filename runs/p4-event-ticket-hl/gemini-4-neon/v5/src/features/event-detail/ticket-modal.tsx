'use client';

import { QrCode } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

interface TicketModalTriggersProps {
  ticket: EventTicket;
}

export function TicketModalTriggers({ ticket }: TicketModalTriggersProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Show ticket QR code"
        title="Show ticket QR code"
        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg bg-[#efeff1] text-[#4c5057] transition-colors hover:bg-[#e5e5e9] hover:text-[#131517] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:min-h-0 md:min-w-0 md:size-[30px]"
      >
        <QrCode className="size-[15px] stroke-[1.9]" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open Apple Wallet pass"
        title="Open ticket pass"
        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg bg-[#efeff1] transition-colors hover:bg-[#e5e5e9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:min-h-0 md:min-w-0 md:size-[30px]"
      >
        <Image
          src="/images/apple-wallet.svg"
          alt=""
          width={16}
          height={14}
          aria-hidden="true"
          className="h-[13px] w-[16px]"
        />
      </button>

      <DialogContent
        backdropClassName="bg-[#b8babd]/62 backdrop-blur-none"
        className="w-[min(calc(100vw-2rem),336px)] rounded-2xl bg-white p-0 shadow-[0_28px_64px_rgba(0,0,0,0.24)] ring-1 ring-black/[0.06] md:top-[143px] md:translate-y-0"
      >
        <div className="p-5 pb-3.5">
          <div className="flex items-center justify-center rounded-xl border border-dashed border-[#d8d9dd] py-[40px]">
            <Image
              src={ticket.qrCodeImageUrl}
              alt={`Ticket QR code for ${ticket.eventTitle}`}
              width={200}
              height={200}
              className="size-[200px]"
            />
          </div>

          <DialogTitle className="mt-3.5 text-[18px] leading-[1.3] font-semibold tracking-[-0.02em] text-[#131517]">
            {ticket.eventTitle}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Ticket pass for {ticket.attendeeName} ({ticket.attendeeEmail}),
            check-in code {ticket.checkInCode}.
          </DialogDescription>
        </div>

        <div className="grid grid-cols-[136px_minmax(0,1fr)] gap-3 border-t border-dotted border-[#d4d5d9] px-5 py-3.5">
          <div className="min-w-0">
            <p className="text-[12.5px] leading-[1.3] font-medium text-[#2c3035]">
              Name
            </p>
            <p className="mt-1 truncate text-[15px] leading-[1.35] font-semibold text-[#131517]">
              {ticket.attendeeName}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-[12.5px] leading-[1.3] font-medium text-[#2c3035]">
              Email
            </p>
            <p
              title={ticket.attendeeEmail}
              className="mt-1 truncate text-[15px] leading-[1.35] font-semibold text-[#131517]"
            >
              {ticket.attendeeEmail}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
