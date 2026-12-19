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

interface TicketPassDialogProps {
  ticket: EventTicket;
}

export function TicketPassDialog({ ticket }: TicketPassDialogProps) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Open Ticket QR Code"
            title="Ticket QR Code"
            className="size-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-neutral-200/80 md:size-9"
          />
        }
      >
        <QrCode className="size-4" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),23rem)] rounded-3xl bg-[var(--surface-elevated)] p-5 shadow-2xl">
        <div className="flex justify-end">
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close ticket pass"
                className="size-9 rounded-full text-[var(--text-secondary)]"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <div className="mt-1 rounded-2xl border border-dashed border-[rgba(19,21,23,0.14)] bg-white p-5">
          <div className="mx-auto flex aspect-square w-full max-w-[216px] items-center justify-center rounded-xl bg-white p-2">
            <Image
              src={ticket.qrCodeImageUrl}
              alt={`Ticket QR code for ${ticket.eventTitle}`}
              width={200}
              height={200}
              className="size-full object-contain"
            />
          </div>

          <DialogTitle className="mt-4 text-center text-base font-semibold tracking-tight text-[var(--text-primary)]">
            {ticket.eventTitle}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Scan this ticket QR code at event check-in.
          </DialogDescription>

          <div
            aria-hidden="true"
            className="my-4 border-t border-dashed border-[rgba(19,21,23,0.14)]"
          />

          <dl className="grid grid-cols-2 gap-4">
            <div className="min-w-0">
              <dt className="text-[11px] font-medium text-[var(--text-secondary)]">
                Name
              </dt>
              <dd className="mt-0.5 truncate text-xs font-semibold text-[var(--text-primary)]">
                {ticket.attendeeName}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] font-medium text-[var(--text-secondary)]">
                Email
              </dt>
              <dd
                title={ticket.attendeeEmail}
                className="mt-0.5 truncate text-xs font-semibold text-[var(--text-primary)]"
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
