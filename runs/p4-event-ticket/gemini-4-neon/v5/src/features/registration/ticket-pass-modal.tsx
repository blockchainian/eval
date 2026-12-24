'use client';

import Image from 'next/image';
import { QrCode, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

interface TicketPassModalProps {
  ticket: EventTicket;
}

export function TicketPassModal({ ticket }: TicketPassModalProps) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Ticket QR Code"
            className="min-h-11 min-w-11 md:min-h-9 md:min-w-9"
          />
        }
      >
        <QrCode className="size-4" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),23rem)] p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <DialogTitle className="text-sm font-medium text-[var(--text-secondary)]">
            Ticket Pass
          </DialogTitle>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close ticket pass"
                className="size-8 rounded-full"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <div className="flex flex-col items-center">
          <div className="flex items-center justify-center rounded-xl border border-dashed border-[rgba(19,21,23,0.14)] bg-white p-5">
            <Image
              src={ticket.qrCodeImageUrl}
              alt={`Ticket QR code for ${ticket.eventTitle}`}
              width={220}
              height={220}
              className="h-[220px] w-[220px] object-contain"
              priority
            />
          </div>

          <p className="mt-4 text-center text-base font-semibold tracking-tight text-[var(--text-primary)]">
            {ticket.eventTitle}
          </p>
        </div>

        <div className="my-4 border-t border-dashed border-[rgba(19,21,23,0.14)]" />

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
              className="mt-0.5 truncate text-sm font-medium text-[var(--text-primary)]"
              title={ticket.attendeeEmail}
            >
              {ticket.attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
