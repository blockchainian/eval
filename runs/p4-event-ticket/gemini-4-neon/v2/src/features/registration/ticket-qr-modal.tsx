'use client';

import Image from 'next/image';
import { QrCode } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

interface TicketQrModalProps {
  ticket: EventTicket;
}

export function TicketQrModal({ ticket }: TicketQrModalProps) {
  return (
    <Dialog>
      <DialogTrigger
        aria-label="Show ticket QR code"
        title="Show ticket QR code"
        className={cn(
          buttonVariants({ variant: 'secondary', size: 'icon' }),
          'size-11 rounded-lg bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-neutral-200/90 md:size-9',
        )}
      >
        <QrCode className="size-[18px]" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),21.5rem)] rounded-[22px] bg-[var(--surface-elevated)] p-5 shadow-2xl ring-1 ring-black/6">
        <DialogTitle className="sr-only">
          Ticket QR Code for {ticket.eventTitle}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Present this QR code at event check-in.
        </DialogDescription>

        <div className="flex flex-col items-center">
          <div className="w-full rounded-2xl border border-dashed border-[rgba(19,21,23,0.14)] bg-white p-4">
            <div className="relative mx-auto aspect-square w-full max-w-[240px] bg-white">
              <Image
                src={ticket.qrCodeImageUrl}
                alt={`Check-in QR code for ${ticket.eventTitle}`}
                width={400}
                height={400}
                className="h-auto w-full object-contain"
              />
            </div>
          </div>

          <p className="mt-4 text-center text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
            {ticket.eventTitle}
          </p>
        </div>

        <div
          aria-hidden="true"
          className="my-4 border-t border-dashed border-[rgba(19,21,23,0.14)]"
        />

        <dl className="grid grid-cols-2 gap-4">
          <div className="min-w-0">
            <dt className="text-[11px] font-medium text-[var(--text-secondary)]">
              Name
            </dt>
            <dd className="mt-0.5 truncate text-sm font-medium text-[var(--text-primary)]">
              {ticket.attendeeName}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="text-[11px] font-medium text-[var(--text-secondary)]">
              Email
            </dt>
            <dd
              title={ticket.attendeeEmail}
              className="mt-0.5 truncate text-sm font-medium text-[var(--text-primary)]"
            >
              {ticket.attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
