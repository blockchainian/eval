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
      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-label="Show ticket QR code"
        onClick={() => {
          setOpen(true);
        }}
        className="size-11 rounded-lg bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-[var(--surface-control-hover)] md:size-9"
      >
        <QrCode className="size-4" aria-hidden="true" />
      </Button>

      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-label="Open Apple Wallet ticket pass"
        onClick={() => {
          setOpen(true);
        }}
        className="size-11 rounded-lg bg-[var(--surface-control)] hover:bg-[var(--surface-control-hover)] md:size-9"
      >
        <Image
          src="/images/apple-wallet.svg"
          alt=""
          width={18}
          height={15}
          aria-hidden="true"
          className="h-[15px] w-[18px]"
        />
      </Button>

      <DialogContent className="w-[min(calc(100vw-2rem),21.5rem)] overflow-hidden rounded-[20px] bg-white p-0 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.3)] ring-1 ring-black/[0.06]">
        <div className="p-5 pb-4">
          <div className="flex items-center justify-center rounded-2xl border border-dashed border-neutral-200 bg-white p-5">
            <Image
              src={ticket.qrCodeImageUrl}
              alt={`Ticket QR code for ${ticket.eventTitle}`}
              width={220}
              height={220}
              className="size-[220px] object-contain"
            />
          </div>
        </div>

        <div className="px-5 pb-4">
          <DialogTitle className="text-[16px] font-semibold tracking-tight text-[var(--text-primary)]">
            {ticket.eventTitle}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Check-in pass for {ticket.attendeeName} ({ticket.attendeeEmail}),
            code {ticket.checkInCode}.
          </DialogDescription>
        </div>

        <div className="border-t border-dashed border-neutral-200" />

        <dl className="grid grid-cols-2 gap-4 px-5 py-4">
          <div className="min-w-0">
            <dt className="text-xs text-[var(--text-secondary)]">Name</dt>
            <dd className="mt-0.5 truncate text-[14px] font-semibold text-[var(--text-primary)]">
              {ticket.attendeeName}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="text-xs text-[var(--text-secondary)]">Email</dt>
            <dd
              className="mt-0.5 truncate text-[14px] font-semibold text-[var(--text-primary)]"
              title={ticket.attendeeEmail}
            >
              {ticket.attendeeEmail}
            </dd>
          </div>
        </dl>

        <DialogClose
          render={
            <button
              type="button"
              className="sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:top-3 focus-visible:right-3 focus-visible:z-10 focus-visible:rounded-lg focus-visible:bg-neutral-900 focus-visible:px-2.5 focus-visible:py-1.5 focus-visible:text-xs focus-visible:font-medium focus-visible:text-white"
            />
          }
        >
          Close ticket pass
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
