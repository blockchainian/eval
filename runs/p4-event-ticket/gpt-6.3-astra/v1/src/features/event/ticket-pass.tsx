'use client';

import { ScanQrCode } from 'lucide-react';
import Image from 'next/image';
import {
  Dialog,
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
      <DialogTrigger
        aria-label="Show ticket QR code"
        className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg bg-[#efeff2] text-[#5c6168] hover:bg-black/10 md:size-[30px]"
      >
        <ScanQrCode size={16} aria-hidden />
      </DialogTrigger>

      <DialogContent
        backdropClassName="bg-[#b4b6b8]/60 backdrop-blur-none backdrop-saturate-[.65]"
        className="top-[min(15dvh,max(1rem,50dvh-216px))] max-h-[calc(100dvh-2rem)] w-[min(340px,100vw-2rem)] translate-y-0 overflow-y-auto bg-white/85 p-0 text-[#131517] shadow-xl backdrop-blur-xl"
      >
        <div className="px-7 pt-7 pb-3">
          <div className="flex justify-center rounded-2xl border-2 border-dashed border-black/[.07] bg-white/25 py-9">
            <Image
              src={ticket.qrCodeImageUrl}
              width={200}
              height={200}
              unoptimized
              loading="eager"
              alt="Ticket QR code"
              className="brightness-[1.04] contrast-[.86]"
            />
          </div>
          <DialogTitle className="mt-4 text-lg leading-[27px] text-inherit">
            {ticket.eventTitle}
          </DialogTitle>
        </div>

        <dl className="grid grid-cols-2 gap-2 border-t-2 border-dotted border-black/[.07] px-7 pt-3 pb-4 font-medium tracking-tight">
          <div>
            <dt className="text-[13px]">Name</dt>
            <dd className="truncate" title={ticket.attendeeName}>{ticket.attendeeName}</dd>
          </div>
          <div>
            <dt className="text-[13px]">Email</dt>
            <dd className="truncate" title={ticket.attendeeEmail}>{ticket.attendeeEmail}</dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
