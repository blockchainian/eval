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

interface TicketModalProps {
  ticket: EventTicket;
  triggerVariant?: 'qr' | 'wallet';
}

export function TicketModal({
  ticket,
  triggerVariant = 'qr',
}: TicketModalProps) {
  const isWalletTrigger = triggerVariant === 'wallet';

  return (
    <Dialog>
      <DialogTrigger
        aria-label={
          isWalletTrigger
            ? 'Open ticket pass for Apple Wallet'
            : 'Show ticket QR code'
        }
        className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg bg-[#eeedf1] text-[#3f444a] transition-colors outline-none hover:bg-[#e4e3e8] focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:h-8 md:w-8"
      >
        {isWalletTrigger ? (
          <Image
            src="/images/apple-wallet.svg"
            alt=""
            width={18}
            height={15}
            className="h-[15px] w-[18px] object-contain"
            aria-hidden="true"
          />
        ) : (
          <QrCode className="size-4" aria-hidden="true" />
        )}
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),21.25rem)] rounded-2xl bg-white p-5 shadow-[0_24px_60px_rgba(15,23,42,0.18)] ring-1 ring-black/[0.06]">
        <div className="flex items-center justify-center rounded-xl border border-dashed border-neutral-200 bg-white p-6">
          <Image
            src={ticket.qrCodeImageUrl}
            alt={`Ticket QR code for ${ticket.eventTitle}`}
            width={216}
            height={216}
            className="size-[216px] object-contain"
          />
        </div>

        <DialogTitle className="mt-4 text-[16px] font-semibold tracking-[-0.01em] text-[#131517]">
          {ticket.eventTitle}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Ticket pass for {ticket.attendeeName} ({ticket.attendeeEmail})
        </DialogDescription>

        <div
          className="-mx-5 my-4 border-t border-dashed border-neutral-200"
          aria-hidden="true"
        />

        <div className="grid grid-cols-2 gap-4">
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
