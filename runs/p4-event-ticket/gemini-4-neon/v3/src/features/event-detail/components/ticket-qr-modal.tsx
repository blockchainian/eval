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

interface TicketQrModalProps {
  ticket: EventTicket;
}

export function TicketQrModal({ ticket }: TicketQrModalProps) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="View Ticket QR Code"
            title="Ticket QR Code"
            className="size-11 rounded-xl bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-neutral-200 md:size-9 md:rounded-lg"
          />
        }
      >
        <QrCode className="size-4" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),22.5rem)] rounded-3xl bg-[var(--surface-elevated)] p-6 shadow-2xl ring-1 ring-black/8">
        <div className="flex justify-end">
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close ticket pass"
                className="-mt-2 -mr-2 size-11 rounded-full text-[var(--text-secondary)] hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] md:size-8"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <DialogDescription className="sr-only">
          Ticket QR code pass for {ticket.eventTitle} assigned to{' '}
          {ticket.attendeeName}.
        </DialogDescription>

        <div className="mt-1 flex flex-col items-center">
          <div className="w-full max-w-[248px] rounded-2xl border border-dashed border-[rgba(19,21,23,0.14)] bg-white p-4">
            <div className="relative mx-auto aspect-square w-full max-w-[208px]">
              <Image
                src={ticket.qrCodeImageUrl}
                alt={`Check-in QR code for ${ticket.eventTitle}`}
                width={400}
                height={400}
                className="size-full object-contain"
              />
            </div>
          </div>

          <DialogTitle className="mt-4 text-center text-base font-semibold tracking-tight text-[var(--text-primary)]">
            {ticket.eventTitle}
          </DialogTitle>
        </div>

        <div
          aria-hidden="true"
          className="my-5 border-t border-dashed border-[rgba(19,21,23,0.14)]"
        />

        <dl className="grid grid-cols-2 gap-4">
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
