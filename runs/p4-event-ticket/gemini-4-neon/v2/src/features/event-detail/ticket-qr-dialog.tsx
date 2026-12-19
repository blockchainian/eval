'use client';

import { QrCode, X } from 'lucide-react';
import Image from 'next/image';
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

interface TicketQrDialogProps {
  ticket: EventTicket;
}

export function TicketQrDialog({ ticket }: TicketQrDialogProps) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Ticket QR Code"
            className="size-11 rounded-lg bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-neutral-200/90 md:size-9"
          />
        }
      >
        <QrCode className="size-[18px]" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),22.5rem)] rounded-2xl bg-[var(--surface-elevated)] p-5 shadow-2xl">
        <div className="flex items-center justify-end">
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close ticket pass"
                className="-mt-1 -mr-1 size-9 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <div className="mt-1 flex flex-col items-center">
          <div className="rounded-2xl border border-dashed border-[rgba(19,21,23,0.14)] bg-white p-4">
            <div className="relative flex size-[216px] items-center justify-center bg-white">
              <Image
                src={ticket.qrCodeImageUrl}
                alt={`Check-in QR code for ${ticket.eventTitle}`}
                width={216}
                height={216}
                className="size-[216px] object-contain"
              />
            </div>
          </div>

          <DialogTitle className="mt-4 text-center text-base font-semibold tracking-tight text-[var(--text-primary)]">
            {ticket.eventTitle}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Ticket QR code pass for {ticket.attendeeName}
          </DialogDescription>
        </div>

        <div
          aria-hidden="true"
          className="my-4 border-t border-dashed border-[rgba(19,21,23,0.14)]"
        />

        <dl className="grid grid-cols-2 gap-4 text-left">
          <div className="min-w-0">
            <dt className="text-xs font-medium text-[var(--text-secondary)]">
              Name
            </dt>
            <dd className="mt-0.5 truncate text-sm font-medium text-[var(--text-primary)]">
              {ticket.attendeeName}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="text-xs font-medium text-[var(--text-secondary)]">
              Email
            </dt>
            <dd
              title={ticket.attendeeEmail}
              className="mt-0.5 block truncate text-sm font-medium text-[var(--text-primary)]"
            >
              {ticket.attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
