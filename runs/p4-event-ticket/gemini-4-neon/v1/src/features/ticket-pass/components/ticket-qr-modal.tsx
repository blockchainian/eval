'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Check, X } from 'lucide-react';
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

interface TicketQrModalProps {
  ticket: EventTicket;
}

export function TicketQrModal({ ticket }: TicketQrModalProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);

  async function copyAttendeeEmail(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      return;
    }

    try {
      await navigator.clipboard.writeText(ticket.attendeeEmail);
      setCopiedEmail(true);
      window.setTimeout(() => {
        setCopiedEmail(false);
      }, 1800);
    } catch {
      // Clipboard access can be restricted in some browser contexts.
    }
  }

  return (
    <DialogContent
      aria-labelledby="ticket-pass-title"
      className="w-[min(calc(100vw-2rem),21.5rem)] rounded-2xl bg-white p-5 shadow-[0_28px_70px_-14px_rgba(19,21,23,0.28),0_6px_20px_-6px_rgba(19,21,23,0.1)] ring-1 ring-[rgba(19,21,23,0.08)]"
    >
      <div className="relative">
        <DialogClose
          aria-label="Close ticket dialog"
          className="absolute -top-2 -right-2 z-10 inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-[#878c94] transition-colors hover:bg-[#f3f5f7] hover:text-[#131517] focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:outline-none"
        >
          <X className="size-4" strokeWidth={1.9} />
        </DialogClose>

        <div className="rounded-xl border border-dashed border-[rgba(19,21,23,0.14)] bg-white p-5">
          <div className="mx-auto aspect-square w-full max-w-[236px] overflow-hidden">
            <Image
              src={ticket.qrCodeImageUrl}
              alt={`Check-in QR code for ${ticket.eventTitle}`}
              width={400}
              height={400}
              sizes="236px"
              className="size-full object-contain"
            />
          </div>
        </div>

        <DialogTitle
          id="ticket-pass-title"
          className="mt-4 text-[17px] leading-snug font-semibold tracking-[-0.015em] text-[#131517]"
        >
          {ticket.eventTitle}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Digital check-in QR pass for {ticket.attendeeName}. Check-in code{' '}
          {ticket.checkInCode}.
        </DialogDescription>

        <div className="my-3.5 h-px bg-[rgba(19,21,23,0.08)]" />

        <div className="grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#878c94]">Name</p>
            <p className="mt-0.5 truncate text-[13px] font-semibold text-[#131517]">
              {ticket.attendeeName}
            </p>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <p className="text-[11px] font-medium text-[#878c94]">Email</p>
              {copiedEmail ? (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#131517]">
                  <Check className="size-2.5" strokeWidth={2.4} />
                  Copied
                </span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => void copyAttendeeEmail()}
              title={ticket.attendeeEmail}
              className="mt-0.5 block w-full cursor-pointer truncate text-left text-[13px] font-semibold text-[#131517] transition-colors hover:text-[#5c6168] focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:outline-none"
            >
              {ticket.attendeeEmail}
            </button>
          </div>
        </div>
      </div>
    </DialogContent>
  );
}
