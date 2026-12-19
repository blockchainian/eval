'use client';

import { QrCode } from 'lucide-react';
import Image from 'next/image';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

interface TicketDialogProps {
  ticket: Pick<EventTicket, 'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl' | 'checkInCode'>;
  triggerClassName: string;
}

/** QR code pass, opened from the QR button or the wallet button. */
export function TicketDialog({ ticket, triggerClassName }: TicketDialogProps) {
  return (
    <Dialog>
      <DialogTrigger aria-label="Show ticket QR code" className={triggerClassName}>
        <QrCode className="size-4" aria-hidden />
      </DialogTrigger>
      <DialogTrigger aria-label="Open wallet pass" className={triggerClassName}>
        <Image src="/images/apple-wallet.svg" alt="" width={16} height={13} className="h-[13px] w-4" unoptimized />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),340px)] overflow-hidden rounded-2xl bg-white/[0.93] backdrop-blur-xl p-0 shadow-[0_24px_80px_rgba(0,0,0,0.18),0_6px_20px_rgba(0,0,0,0.08)] ring-0 md:top-[142px] md:translate-y-0">
        <div className="px-7 pt-7">
          <div className="flex aspect-[284/275] items-center justify-center rounded-2xl border-[1.5px] border-dashed border-[var(--border-dashed)] bg-[var(--surface-ticket-inner)]">
            <Image
              src={ticket.qrCodeImageUrl}
              alt="Ticket QR code"
              width={200}
              height={200}
              className="aspect-square w-[70%] max-w-[200px] [image-rendering:pixelated]"
            />
          </div>
          <DialogTitle className="mt-[18px] text-lg leading-6 font-semibold text-[var(--text-primary)]">
            {ticket.eventTitle}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Check-in code {ticket.checkInCode}
          </DialogDescription>
        </div>

        <dl className="mt-3.5 grid grid-cols-[minmax(0,147fr)_minmax(0,137fr)] border-t-[1.5px] border-dashed border-[var(--border-dashed)] px-7 pt-3.5 pb-4">
          <div className="min-w-0 pr-3">
            <dt className="text-[13px] leading-5 text-[var(--text-primary)]">Name</dt>
            <dd className="truncate text-base leading-6 font-medium text-[var(--text-primary)]">
              {ticket.attendeeName}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[13px] leading-5 text-[var(--text-primary)]">Email</dt>
            <dd
              title={ticket.attendeeEmail}
              className="truncate text-base leading-6 font-medium text-[var(--text-primary)]"
            >
              {ticket.attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
