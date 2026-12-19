'use client';

import { ScanQrCode } from 'lucide-react';
import Image from 'next/image';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

type TicketDialogProps = Pick<
  EventTicket,
  'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl' | 'checkInCode'
> & { triggerClassName: string };

/** The ticket pass: opened from the QR button or the wallet button of the registration card. */
export function TicketDialog({
  eventTitle,
  attendeeName,
  attendeeEmail,
  qrCodeImageUrl,
  checkInCode,
  triggerClassName,
}: TicketDialogProps) {
  return (
    <Dialog>
      <DialogTrigger aria-label="Show ticket QR code" className={triggerClassName}>
        <ScanQrCode className="size-4" aria-hidden />
      </DialogTrigger>
      <DialogTrigger aria-label="Open wallet pass" className={triggerClassName}>
        <Image src="/images/apple-wallet.svg" alt="" width={14} height={12} className="h-3 w-3.5" />
      </DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),340px)] overflow-hidden md:top-[15%] md:translate-y-0 rounded-[18px] bg-white/95 p-0 shadow-[0_24px_64px_rgba(0,0,0,0.18)] backdrop-blur-xl">
        <div className="px-7 pt-7">
          <div className="flex aspect-[284/275] items-center justify-center rounded-xl border-2 border-dashed border-neutral-200 bg-[#f7f7f7]">
            <Image
              src={qrCodeImageUrl}
              alt={`Ticket QR code for ${eventTitle}`}
              width={200}
              height={200}
              className="size-[200px] max-w-[72%] object-contain"
            />
          </div>
          <DialogTitle className="mt-4 text-lg leading-7 font-semibold tracking-[-0.01em] text-ink">{eventTitle}</DialogTitle>
          <DialogDescription className="sr-only">
            Show this QR code at check-in. Check-in code {checkInCode}.
          </DialogDescription>
        </div>
        <div aria-hidden className="mt-3 border-t-2 border-dotted border-neutral-200" />
        <dl className="grid grid-cols-2 gap-x-1 px-7 pt-3.5 pb-4">
          <div className="min-w-0">
            <dt className="text-[13px] text-ink">Name</dt>
            <dd className="truncate text-base font-medium tracking-[-0.01em] text-ink">{attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[13px] text-ink">Email</dt>
            <dd title={attendeeEmail} className="truncate text-base font-medium tracking-[-0.01em] text-ink">
              {attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}

