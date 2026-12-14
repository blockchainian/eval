'use client';

import { QrCode } from 'lucide-react';
import Image from 'next/image';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { cardIconButtonClassName } from '@/features/registration/card-controls';
import type { EventTicket } from '@/types/event';

interface TicketPassDialogProps {
  ticket: Pick<
    EventTicket,
    'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl' | 'checkInCode'
  >;
}

export function TicketPassDialog({ ticket }: TicketPassDialogProps) {
  return (
    <Dialog>
      <DialogTrigger aria-label="Show ticket QR code" className={cardIconButtonClassName}>
        <QrCode aria-hidden />
      </DialogTrigger>
      <DialogTrigger aria-label="Show ticket pass for Apple Wallet" className={cardIconButtonClassName}>
        <Image src="/images/apple-wallet.svg" alt="" width={18} height={18} unoptimized className="size-[18px]" />
      </DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),340px)] rounded-[20px] md:top-[15dvh] md:translate-y-0 bg-ticket p-0 shadow-[0_24px_64px_-12px_rgba(19,21,23,0.28)] ring-black/[0.06]">
        <div className="px-7 pt-7">
          <div className="flex aspect-[282/272] items-center justify-center rounded-2xl border border-dashed border-black/15">
            <Image
              src={ticket.qrCodeImageUrl}
              alt={`Ticket QR code for ${ticket.eventTitle}`}
              width={200}
              height={200}
              className="aspect-square w-[71%] max-w-[200px] mix-blend-multiply"
            />
          </div>
          <DialogTitle className="mt-4 text-[18px] leading-6 font-semibold tracking-tight text-ink">
            {ticket.eventTitle}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Show this code at check-in. Check-in code {ticket.checkInCode}.
          </DialogDescription>
        </div>
        <div aria-hidden className="mt-3 border-t-2 border-dotted border-black/[0.08]" />
        <dl className="grid grid-cols-2 gap-3 px-7 pt-3 pb-4">
          <div className="min-w-0">
            <dt className="text-[12px] leading-5 text-ink">Name</dt>
            <dd className="truncate text-[15.5px] leading-6 font-medium text-ink">{ticket.attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[12px] leading-5 text-ink">Email</dt>
            <dd title={ticket.attendeeEmail} className="truncate text-[15.5px] leading-6 font-medium text-ink">
              {ticket.attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
