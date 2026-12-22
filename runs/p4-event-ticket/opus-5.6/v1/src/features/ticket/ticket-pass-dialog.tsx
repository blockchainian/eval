'use client';

import { QrCode } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDismissButton,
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
        aria-label="Ticket QR Code"
        title="Ticket QR Code"
        className={buttonVariants({ variant: 'secondary', size: 'icon' })}
      >
        <QrCode aria-hidden className="size-4" />
      </DialogTrigger>

      <DialogContent className="p-0">
        <DialogDismissButton />

        <div className="flex flex-col items-center px-5 pt-14 pb-5">
          <div className="rounded-2xl border border-dashed border-[rgba(19,21,23,0.14)] bg-white p-6">
            {/* Served unoptimized: lossy recompression would soften the QR module edges. */}
            <Image
              src={qrCodeImageUrl}
              alt={`Ticket QR code for ${eventTitle}`}
              width={200}
              height={200}
              unoptimized
              className="size-50 object-contain"
            />
          </div>

          <DialogTitle className="mt-5 text-center text-lg text-balance">{eventTitle}</DialogTitle>
        </div>

        <dl className="mx-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-8 border-t border-dashed border-[rgba(19,21,23,0.14)] py-4 text-sm">
          <div className="min-w-0">
            <dt className="text-xs text-ink-muted">Name</dt>
            <dd className="mt-0.5 max-w-32 truncate font-medium">{attendeeName}</dd>
          </div>

          <div className="min-w-0">
            <dt className="text-xs text-ink-muted">Email</dt>
            <dd className="mt-0.5 truncate font-medium" title={attendeeEmail}>
              {attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
