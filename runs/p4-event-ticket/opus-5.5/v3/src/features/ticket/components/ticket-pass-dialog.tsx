'use client';

import { QrCode } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogCloseIconButton,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

type TicketPassDialogProps = {
  ticket: Pick<EventTicket, 'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'>;
  triggerClassName?: string;
};

const QR_SIZE = 400;

export function TicketPassDialog({ ticket, triggerClassName }: TicketPassDialogProps) {
  return (
    <Dialog>
      <DialogTrigger
        aria-label="Show ticket QR code"
        className={cn(buttonVariants({ variant: 'secondary', size: 'icon' }), triggerClassName)}
      >
        <QrCode aria-hidden className="size-[18px]" />
      </DialogTrigger>
      <DialogTrigger
        aria-label="Add to Apple Wallet"
        title="Add the ticket pass to Apple Wallet"
        className={cn(buttonVariants({ variant: 'secondary', size: 'icon' }), triggerClassName)}
      >
        <Image src="/images/apple-wallet.svg" alt="" width={20} height={20} unoptimized />
      </DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),22rem)] p-4">
        <div className="flex items-center justify-between">
          <DialogDescription className="text-xs font-medium tracking-wide text-ink-secondary uppercase">
            Ticket Pass
          </DialogDescription>
          <DialogCloseIconButton />
        </div>

        <div className="mt-2 rounded-xl border border-dashed border-ticket-rule bg-white p-4">
          <Image
            src={ticket.qrCodeImageUrl}
            alt={`Ticket QR code for ${ticket.attendeeName}`}
            width={QR_SIZE}
            height={QR_SIZE}
            unoptimized
            className="aspect-square h-auto w-full object-contain [image-rendering:pixelated]"
          />
        </div>

        <DialogTitle className="mt-4 text-center text-base font-semibold text-ink">
          {ticket.eventTitle}
        </DialogTitle>

        <hr className="my-4 border-0 border-t border-dashed border-ticket-rule" />

        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div className="min-w-0">
            <dt className="text-xs text-ink-secondary">Name</dt>
            <dd className="truncate font-medium text-ink">{ticket.attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-ink-secondary">Email</dt>
            <dd className="truncate font-medium text-ink" title={ticket.attendeeEmail}>
              {ticket.attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
