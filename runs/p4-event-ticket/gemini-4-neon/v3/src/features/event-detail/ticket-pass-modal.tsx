'use client';

import Image from 'next/image';
import { X } from 'lucide-react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

interface TicketPassModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticket: Pick<
    EventTicket,
    'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'
  >;
}

export function TicketPassModal({
  open,
  onOpenChange,
  ticket,
}: TicketPassModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(calc(100vw-2rem),23rem)] rounded-2xl bg-[var(--surface-elevated)] p-6">
        <DialogTitle className="sr-only">Ticket QR Code Pass</DialogTitle>

        <div className="mb-3 flex justify-end">
          <DialogClose
            aria-label="Close ticket pass"
            className="inline-flex size-11 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-neutral-100 hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:size-8"
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <div className="rounded-xl border border-dashed border-[rgba(19,21,23,0.14)] bg-white p-5">
          <Image
            src={ticket.qrCodeImageUrl}
            alt={`QR code ticket pass for ${ticket.eventTitle}`}
            width={220}
            height={220}
            className="mx-auto aspect-square w-full max-w-[220px] object-contain"
          />
        </div>

        <p className="mt-4 text-center text-base font-semibold tracking-tight text-[var(--text-primary)]">
          {ticket.eventTitle}
        </p>

        <div
          className="my-4 border-t border-dashed border-[rgba(19,21,23,0.14)]"
          aria-hidden="true"
        />

        <div className="grid grid-cols-2 gap-4">
          <div className="min-w-0">
            <p className="text-xs text-[var(--text-secondary)]">Name</p>
            <p className="mt-0.5 truncate text-sm font-medium text-[var(--text-primary)]">
              {ticket.attendeeName}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-xs text-[var(--text-secondary)]">Email</p>
            <p
              className="mt-0.5 truncate text-sm font-medium text-[var(--text-primary)]"
              title={ticket.attendeeEmail}
            >
              {ticket.attendeeEmail}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
