'use client';

import { ScanQrCode, X } from 'lucide-react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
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
}

export function TicketQrDialog({
  eventTitle,
  attendeeName,
  attendeeEmail,
  qrCodeImageUrl,
}: TicketQrDialogProps) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button variant="soft" size="responsiveIcon" aria-label="Show ticket QR code" />
        }
      >
        <ScanQrCode aria-hidden className="size-4" />
      </DialogTrigger>

      <DialogContent className="top-[max(1rem,min(15dvh,calc(100dvh-32rem)))] w-[min(calc(100vw-2rem),340px)] translate-y-0 bg-[#f8f8f8] p-0 shadow-[0_16px_32px_rgba(19,21,23,0.28)]">
        <div className="max-h-[calc(100dvh-5.5rem)] overflow-y-auto rounded-2xl">
          <div className="px-7 pt-7 pb-[13px]">
            <div className="flex h-[276px] items-center justify-center rounded-2xl border-2 border-dashed border-neutral-200">
              <Image
                src={qrCodeImageUrl}
                alt={`Ticket QR code for ${attendeeName}`}
                width={200}
                height={200}
                loading="eager"
                className="size-[200px] mix-blend-multiply"
              />
            </div>
            <DialogTitle className="mt-[18px] text-lg/6 text-primary">{eventTitle}</DialogTitle>
          </div>

          <dl className="grid grid-cols-[146fr_138fr] border-t-2 border-dotted border-neutral-200 px-7 pt-[13px] pb-[13px]">
            <div className="min-w-0 pr-2">
              <dt className="text-[13px]/[18px]">Name</dt>
              <dd className="truncate text-base/[26px] font-medium">{attendeeName}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[13px]/[18px]">Email</dt>
              <dd title={attendeeEmail} className="truncate text-base/[26px] font-medium">
                {attendeeEmail}
              </dd>
            </div>
          </dl>
        </div>

        {/* Shown below the pass on touch layouts, and only on keyboard focus on desktop. */}
        <DialogClose
          aria-label="Close ticket"
          className="absolute top-full left-1/2 mt-3 flex size-11 -translate-x-1/2 items-center justify-center rounded-full bg-elevated text-secondary shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/70 lg:not-focus-visible:sr-only"
        >
          <X aria-hidden className="size-5" />
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
