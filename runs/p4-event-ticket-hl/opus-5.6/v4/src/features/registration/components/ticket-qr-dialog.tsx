'use client';

import Image from 'next/image';
import { useRef } from 'react';
import { TicketQrIcon } from '@/components/icons/ticket-qr-icon';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface TicketQrDialogProps {
  eventTitle: string;
  attendeeName: string;
  attendeeEmail: string;
  qrCodeImageUrl: string;
  triggerClassName: string;
}

export function TicketQrDialog({
  eventTitle,
  attendeeName,
  attendeeEmail,
  qrCodeImageUrl,
  triggerClassName,
}: TicketQrDialogProps) {
  const ticketRef = useRef<HTMLDivElement>(null);

  return (
    <Dialog>
      <DialogTrigger aria-label="Show ticket QR code" className={triggerClassName}>
        <TicketQrIcon className="size-3.5" />
      </DialogTrigger>

      <DialogContent
        ref={ticketRef}
        initialFocus={ticketRef}
        className="top-[15dvh] max-h-[80dvh] w-[min(calc(100vw-2rem),340px)] translate-y-0 bg-[rgb(250_250_250/0.96)] p-0 backdrop-blur-2xl"
      >
        <div className="px-7 pt-7">
          <div className="flex h-[276px] items-center justify-center rounded-2xl border-2 border-dashed border-[#e8e8e9]">
            <Image
              src={qrCodeImageUrl}
              alt={`Ticket QR code for ${eventTitle}`}
              width={200}
              height={200}
              className="mix-blend-multiply"
            />
          </div>
          <DialogTitle className="mt-4 pb-[13px] text-lg leading-[27px] text-[var(--text-primary)]">
            {eventTitle}
          </DialogTitle>
        </div>

        <dl className="grid grid-cols-[146px_minmax(0,1fr)] border-t-2 border-dotted border-[#e8e8e9] px-7 pt-2.5 pb-4">
          <div className="min-w-0 pr-2">
            <dt className="text-[13px] leading-5">Name</dt>
            <dd className="truncate leading-6 font-medium">{attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[13px] leading-5">Email</dt>
            <dd className="truncate leading-6 font-medium" title={attendeeEmail}>
              {attendeeEmail}
            </dd>
          </div>
        </dl>

        {/* Hidden until focused so the pass matches its design while staying closable by keyboard and screen reader. */}
        <DialogClose className="sr-only rounded-lg bg-white text-sm font-medium focus-visible:not-sr-only focus-visible:absolute focus-visible:top-1 focus-visible:right-1 focus-visible:px-3 focus-visible:py-1">
          Close
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
