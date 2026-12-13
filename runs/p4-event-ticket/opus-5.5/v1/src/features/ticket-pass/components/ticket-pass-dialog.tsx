'use client';

import { QrCode } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogCloseButton,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

type TicketPassDialogProps = Pick<
  EventTicket,
  'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'
>;

export function TicketPassDialog({
  eventTitle,
  attendeeName,
  attendeeEmail,
  qrCodeImageUrl,
}: TicketPassDialogProps) {
  return (
    <Dialog>
      <DialogTrigger
        aria-label="Show ticket QR code"
        className={buttonVariants({ variant: 'secondary', size: 'icon' })}
      >
        <QrCode aria-hidden className="size-[18px]" />
      </DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),21.5rem)] p-0">
        <DialogCloseButton label="Close ticket dialog" className="top-1 right-1 md:top-2 md:right-2" />
        <div className="px-6 pt-12 pb-5 md:pt-10">
          <div className="rounded-xl border border-dashed border-[var(--border-dashed)] bg-elevated p-4">
            <Image
              src={qrCodeImageUrl}
              alt={`Check-in QR code for ${eventTitle}`}
              width={400}
              height={400}
              unoptimized
              className="aspect-square w-full [image-rendering:pixelated]"
            />
          </div>
          <DialogTitle className="mt-4 text-center text-[17px] leading-snug font-semibold tracking-[-0.01em] text-balance">
            {eventTitle}
          </DialogTitle>
        </div>
        <dl className="grid grid-cols-2 gap-4 border-t border-hairline px-6 py-4">
          <div className="min-w-0">
            <dt className="text-xs text-ink-secondary">Name</dt>
            <dd className="mt-0.5 truncate text-sm font-semibold text-ink" title={attendeeName}>
              {attendeeName}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-ink-secondary">Email</dt>
            <dd className="mt-0.5 truncate text-sm font-semibold text-ink" title={attendeeEmail}>
              {attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
