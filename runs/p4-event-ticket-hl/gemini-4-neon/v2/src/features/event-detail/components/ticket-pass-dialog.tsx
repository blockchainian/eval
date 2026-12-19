'use client';

import { QrCode } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

interface TicketPassDialogProps {
  ticket: EventTicket;
}

export function TicketPassDialog({ ticket }: TicketPassDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="icon"
          onClick={() => setOpen(true)}
          aria-label="Show ticket QR code"
          className="size-11 rounded-lg bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-[var(--surface-control-hover)] md:size-9"
        >
          <QrCode className="size-4" aria-hidden="true" />
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="icon"
          onClick={() => setOpen(true)}
          aria-label="Open wallet ticket pass"
          className="size-11 rounded-lg bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-[var(--surface-control-hover)] md:size-9"
        >
          <Image
            src="/images/apple-wallet.svg"
            alt=""
            width={18}
            height={15}
            className="h-[15px] w-[18px]"
          />
        </Button>
      </div>

      <DialogContent className="w-[min(calc(100vw-2rem),21.25rem)] rounded-[20px] bg-[var(--surface-elevated)] p-5 shadow-[0_24px_60px_rgba(0,0,0,0.18)] ring-1 ring-black/[0.06]">
        <DialogDescription className="sr-only">
          Ticket QR code pass for {ticket.eventTitle}, attendee{' '}
          {ticket.attendeeName}. Press Escape to close.
        </DialogDescription>

        <div className="flex items-center justify-center rounded-2xl border border-dashed border-black/15 bg-white p-5">
          <Image
            src={ticket.qrCodeImageUrl}
            alt={`Ticket QR code for ${ticket.eventTitle}`}
            width={220}
            height={220}
            className="aspect-square w-[212px] max-w-full object-contain"
          />
        </div>

        <DialogTitle className="mt-4 text-[17px] font-semibold leading-snug tracking-[-0.015em] text-[var(--text-primary)]">
          {ticket.eventTitle}
        </DialogTitle>

        <div className="my-3.5 border-t border-dashed border-black/12" />

        <dl className="grid grid-cols-2 gap-3">
          <div className="min-w-0">
            <dt className="text-[12px] font-normal text-[var(--text-secondary)]">
              Name
            </dt>
            <dd className="mt-0.5 truncate text-[14.5px] font-semibold text-[var(--text-primary)]">
              {ticket.attendeeName}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[12px] font-normal text-[var(--text-secondary)]">
              Email
            </dt>
            <dd
              title={ticket.attendeeEmail}
              className="mt-0.5 truncate text-[14.5px] font-semibold text-[var(--text-primary)]"
            >
              {ticket.attendeeEmail}
            </dd>
          </div>
        </dl>

        <DialogClose className="sr-only focus-visible:not-sr-only focus-visible:mt-4 focus-visible:inline-flex focus-visible:min-h-10 focus-visible:w-full focus-visible:items-center focus-visible:justify-center focus-visible:rounded-lg focus-visible:bg-[var(--surface-control)] focus-visible:text-sm focus-visible:font-medium focus-visible:text-[var(--text-primary)]">
          Close ticket modal
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
