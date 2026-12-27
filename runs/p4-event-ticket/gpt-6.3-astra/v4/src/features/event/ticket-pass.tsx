'use client';

import Image from 'next/image';
import { ScanQrCode, X } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

type TicketPassProps = Pick<EventTicket, 'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'>;

export function TicketPass({ eventTitle, attendeeName, attendeeEmail, qrCodeImageUrl }: TicketPassProps) {
  return (
    <Dialog>
      <DialogTrigger aria-label="Show ticket QR code" className="grid size-11 place-items-center rounded-lg bg-[#f0eff2] text-[#606365] hover:bg-neutral-200 md:size-[30px]">
        <ScanQrCode size={16} />
      </DialogTrigger>
      <DialogContent className="top-[clamp(3dvh,calc(50dvh-216px),15dvh)] max-h-[94dvh] w-[min(340px,calc(100vw-32px))] translate-y-0 overflow-auto bg-white/85 p-0 shadow-[0_5px_8px_#0002,0_34px_70px_#0003] backdrop-blur-xl">
        <DialogClose aria-label="Close ticket" className="absolute top-0 right-0 grid size-11 place-items-center rounded-full bg-white md:hidden">
          <X size={18} />
        </DialogClose>
        <div className="px-7 pt-7 pb-2.5">
          <div className="grid place-items-center rounded-2xl border-2 border-dashed border-black/7 px-3 py-9">
            <Image unoptimized src={qrCodeImageUrl} width={200} height={200} alt="Ticket QR code" className="opacity-[0.92] mix-blend-multiply" />
          </div>
          <DialogTitle className="mt-4 text-lg/7 tracking-[-0.025em]">{eventTitle}</DialogTitle>
        </div>
        <dl className="grid grid-cols-2 gap-2 border-t-2 border-dotted border-black/8 px-7 pt-3 pb-4">
          <div>
            <dt className="text-[13px]/5">Name</dt>
            <dd className="truncate font-medium tracking-[-0.02em]">{attendeeName}</dd>
          </div>
          <div>
            <dt className="text-[13px]/5">Email</dt>
            <dd className="truncate font-medium tracking-[-0.02em]" title={attendeeEmail}>{attendeeEmail}</dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
