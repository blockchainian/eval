'use client';

import { ScanQrCode, X } from 'lucide-react';
import Image from 'next/image';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { registrationControl } from '@/features/event/registration-control';
import type { EventTicket } from '@/types/event';

export function TicketDialog({ eventTitle, attendeeName, attendeeEmail, qrCodeImageUrl }: Pick<EventTicket, 'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'>) {
  return (
    <Dialog>
      <DialogTrigger aria-label="Show Ticket QR Code" className={`${registrationControl} w-11 p-0 md:w-[30px]`}>
        <ScanQrCode size={16} aria-hidden />
      </DialogTrigger>
      <DialogTrigger aria-label="View ticket pass" className={`${registrationControl} w-11 p-0 md:w-[30px]`}>
        <Image src="/images/apple-wallet.svg" width={15} height={15} alt="" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),340px)] bg-[#f7f7f7] p-0 md:top-[max(230px,38%)]">
        <DialogTitle className="sr-only">Ticket QR Code</DialogTitle>
        <div className="px-7 pt-7 pb-3.5">
          <div className="grid aspect-[284/276] place-items-center rounded-[18px] border-2 border-dashed border-black/8">
            <Image src={qrCodeImageUrl} width={200} height={200} alt="Ticket QR Code" unoptimized className="h-auto w-[71%] [image-rendering:pixelated]" />
          </div>
          <h2 className="mt-4 text-lg font-bold tracking-tight">{eventTitle}</h2>
        </div>

        <dl className="grid grid-cols-2 gap-2 border-t-2 border-dotted border-black/8 px-7 pt-3 pb-4">
          <div>
            <dt className="text-[13px]">Name</dt>
            <dd className="mt-0.5 font-semibold">{attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[13px]">Email</dt>
            <dd className="mt-0.5 truncate font-semibold" title={attendeeEmail}>{attendeeEmail}</dd>
          </div>
        </dl>
        <DialogClose aria-label="Close ticket" className="absolute top-1 right-1 grid size-11 place-items-center rounded-full bg-[#f7f7f7] md:hidden">
          <X size={18} aria-hidden />
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
