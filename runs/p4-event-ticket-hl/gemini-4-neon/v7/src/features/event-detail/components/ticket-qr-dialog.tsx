'use client';

import { QrCode } from 'lucide-react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Show ticket QR code"
            title="Show ticket QR code"
            className="size-11 rounded-lg bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-[var(--surface-control-hover)] md:size-8"
          >
            <QrCode className="size-4" aria-hidden="true" />
          </Button>
        }
      />

      <DialogContent className="w-[min(calc(100vw-2rem),21.25rem)] rounded-2xl bg-white p-4 shadow-[0_24px_60px_rgba(19,21,23,0.18)] ring-1 ring-black/6">
        <div className="flex items-center justify-center rounded-xl border border-dashed border-neutral-200 bg-white p-6">
          <Image
            src={qrCodeImageUrl}
            alt={`Ticket QR code for ${eventTitle}`}
            width={200}
            height={200}
            loading="eager"
            className="size-[200px] object-contain"
          />
        </div>

        <DialogTitle className="mt-4 px-1 text-[17px] leading-snug font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
          {eventTitle}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Ticket pass for {attendeeName} ({attendeeEmail}). Press Escape to close.
        </DialogDescription>

        <div className="my-3.5 border-t border-dashed border-neutral-200" />

        <div className="grid grid-cols-2 gap-4 px-1 pb-1">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--text-secondary)]">Name</p>
            <p className="mt-0.5 truncate text-sm font-semibold text-[var(--text-primary)]">
              {attendeeName}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--text-secondary)]">Email</p>
            <p
              className="mt-0.5 truncate text-sm font-semibold text-[var(--text-primary)]"
              title={attendeeEmail}
            >
              {attendeeEmail}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
