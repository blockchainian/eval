'use client';

import { QrCode } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

interface TicketQrModalProps {
  ticket: EventTicket;
}

export function TicketQrModal({ ticket }: TicketQrModalProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="icon"
          onClick={() => setOpen(true)}
          aria-label="Open ticket QR code"
          className="size-11 rounded-[8px] bg-[#eeedf1] text-[#454a52] hover:bg-[#e3e2e7] md:size-[30px]"
        >
          <QrCode className="size-[15px] stroke-[1.9]" aria-hidden="true" />
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="icon"
          onClick={() => setOpen(true)}
          aria-label="View Apple Wallet ticket pass"
          className="size-11 rounded-[8px] bg-[#eeedf1] hover:bg-[#e3e2e7] md:size-[30px]"
        >
          <Image
            src="/images/apple-wallet.svg"
            alt=""
            width={16}
            height={14}
            className="h-[13px] w-[16px]"
          />
        </Button>
      </div>

      <DialogContent className="top-[358px] w-[min(calc(100vw-2rem),340px)] overflow-hidden rounded-[16px] bg-white p-0 shadow-[0_28px_70px_rgba(19,21,23,0.22)] ring-1 ring-black/[0.06]">
        <div className="px-[22px] pt-[22px] pb-3.5">
          <div className="flex items-center justify-center rounded-[12px] border-[1.5px] border-dashed border-[#e2e4e8] bg-white px-[38px] pt-[43px] pb-[34px]">
            <Image
              src={ticket.qrCodeImageUrl}
              alt={`Ticket QR code for ${ticket.eventTitle}`}
              width={200}
              height={200}
              className="size-[200px] object-contain"
              priority
            />
          </div>

          <DialogTitle className="mt-4 text-[17px] font-semibold tracking-[-0.015em] text-[#131517]">
            {ticket.eventTitle}
          </DialogTitle>

          <DialogDescription className="sr-only">
            Event check-in ticket pass for {ticket.attendeeName} ({ticket.attendeeEmail})
          </DialogDescription>
        </div>

        <div className="border-t-[1.5px] border-dashed border-[#e2e4e8] px-[22px] py-4">
          <div className="grid grid-cols-[120px_minmax(0,1fr)] gap-3">
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-[#3b3f45]">Name</p>
              <p className="mt-0.5 truncate text-[16px] font-semibold text-[#131517]">
                {ticket.attendeeName}
              </p>
            </div>

            <div className="min-w-0">
              <p className="text-[12px] font-medium text-[#3b3f45]">Email</p>
              <p
                className="mt-0.5 truncate text-[16px] font-semibold text-[#131517]"
                title={ticket.attendeeEmail}
              >
                {ticket.attendeeEmail}
              </p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
