'use client';

import { QrCode } from 'lucide-react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface TicketDialogProps {
  eventTitle: string;
  attendeeName: string;
  attendeeEmail: string;
  qrCodeImageUrl: string;
}

export function TicketDialog({
  eventTitle,
  attendeeName,
  attendeeEmail,
  qrCodeImageUrl,
}: TicketDialogProps) {
  return (
    <Dialog>
      <DialogTrigger
        render={<Button variant="secondary" size="icon" aria-label="Ticket QR Code" />}
      >
        <QrCode aria-hidden className="size-4" />
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Your Ticket</DialogTitle>
        </DialogHeader>

        <div className="mt-3 rounded-2xl border border-dashed border-[rgba(19,21,23,0.14)] bg-white p-6">
          {/* Served unoptimized so lossy re-encoding never softens the QR modules. */}
          <Image
            src={qrCodeImageUrl}
            alt="Ticket QR code"
            width={400}
            height={400}
            unoptimized
            className="mx-auto aspect-square h-auto w-full max-w-60 object-contain"
          />
        </div>
        <p className="mt-4 text-center font-semibold tracking-tight text-ink">{eventTitle}</p>

        <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-6 border-t border-dashed border-[rgba(19,21,23,0.14)] pt-4 text-sm">
          <div className="min-w-0">
            <dt className="text-xs text-ink-secondary">Name</dt>
            <dd className="mt-0.5 max-w-32 truncate font-medium text-ink">{attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-ink-secondary">Email</dt>
            <dd title={attendeeEmail} className="mt-0.5 truncate font-medium text-ink">
              {attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
