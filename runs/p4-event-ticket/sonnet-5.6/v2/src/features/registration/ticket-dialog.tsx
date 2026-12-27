'use client';

import { ScanQrCode, X } from 'lucide-react';
import Image from 'next/image';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface TicketDialogProps {
  triggerClassName: string;
  eventTitle: string;
  attendeeName: string;
  attendeeEmail: string;
  qrCodeImageUrl: string;
}

export function TicketDialog({
  triggerClassName,
  eventTitle,
  attendeeName,
  attendeeEmail,
  qrCodeImageUrl,
}: TicketDialogProps) {
  return (
    <Dialog>
      <DialogTrigger aria-label="Show ticket QR code" className={triggerClassName}>
        <ScanQrCode aria-hidden className="size-3.5" />
      </DialogTrigger>

      <DialogContent className="top-[15dvh] max-h-[80dvh] w-[min(calc(100vw-2rem),340px)] translate-y-0 bg-card p-0">
        <div className="px-7 pt-7 pb-3">
          <div className="flex h-[275px] items-center justify-center rounded-2xl border-2 border-dashed border-neutral-200">
            <Image src={qrCodeImageUrl} alt="Ticket QR code" width={200} height={200} />
          </div>
          <DialogTitle className="mt-4 text-lg leading-7 text-primary">{eventTitle}</DialogTitle>
        </div>

        {/* Attendee details below the ticket's tear line */}
        <dl className="grid grid-cols-2 gap-2 border-t-2 border-dotted border-neutral-200 px-7 pt-3.5 pb-4 text-primary">
          <div className="min-w-0">
            <dt className="text-[13px] leading-[18px]">Name</dt>
            <dd className="mt-px truncate font-medium">{attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[13px] leading-[18px]">Email</dt>
            <dd title={attendeeEmail} className="mt-px truncate font-medium">
              {attendeeEmail}
            </dd>
          </div>
        </dl>

        {/* Invisible until focused by keyboard; Escape and the backdrop also close the ticket. */}
        <DialogClose
          aria-label="Close ticket"
          className="absolute top-1 right-1 flex size-11 items-center justify-center rounded-xl bg-control text-primary opacity-0 outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-neutral-900"
        >
          <X aria-hidden className="size-4" />
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
