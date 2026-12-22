'use client';

import { QrCode, X } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

interface TicketPassDialogProps {
  ticket: Pick<
    EventTicket,
    'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl' | 'checkInCode'
  >;
}

export function TicketPassDialog({ ticket }: TicketPassDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Show ticket QR code"
            title="Ticket QR Code"
            className="min-h-11 min-w-11 rounded-lg bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-[#e5e3ea] md:min-h-9 md:min-w-9 md:size-9"
          />
        }
      >
        <QrCode className="size-4" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),21.5rem)] rounded-[22px] bg-[var(--surface-elevated)] p-5 shadow-2xl ring-1 ring-black/8">
        <div className="relative">
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close ticket pass"
                className="absolute -top-2 -right-2 min-h-11 min-w-11 rounded-full text-[var(--text-secondary)] hover:bg-[var(--surface-control)] md:min-h-8 md:min-w-8 md:size-8"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>

          <DialogDescription className="sr-only">
            Check-in ticket pass for {ticket.eventTitle}
          </DialogDescription>

          {/* QR frame with dashed border and quiet zone */}
          <div className="mx-auto mt-2 flex max-w-[244px] items-center justify-center rounded-2xl border border-dashed border-[rgba(19,21,23,0.14)] bg-white p-4">
            <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-white">
              <Image
                src={ticket.qrCodeImageUrl}
                alt={`Ticket QR code for ${ticket.eventTitle}`}
                width={400}
                height={400}
                sizes="212px"
                className="h-auto w-full object-contain"
              />
            </div>
          </div>

          <DialogTitle className="mt-4 text-center text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
            {ticket.eventTitle}
          </DialogTitle>

          {/* Dashed divider */}
          <div
            className="my-4 border-t border-dashed border-[rgba(19,21,23,0.14)]"
            aria-hidden="true"
          />

          {/* Attendee metadata */}
          <dl className="grid grid-cols-2 gap-4">
            <div className="min-w-0">
              <dt className="text-[11px] font-medium text-[var(--text-secondary)]">
                Name
              </dt>
              <dd className="mt-0.5 truncate text-[13px] font-medium text-[var(--text-primary)]">
                {ticket.attendeeName}
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="text-[11px] font-medium text-[var(--text-secondary)]">
                Email
              </dt>
              <dd
                className="mt-0.5 truncate text-[13px] font-medium text-[var(--text-primary)]"
                title={ticket.attendeeEmail}
              >
                {ticket.attendeeEmail}
              </dd>
            </div>
          </dl>
        </div>
      </DialogContent>
    </Dialog>
  );
}
