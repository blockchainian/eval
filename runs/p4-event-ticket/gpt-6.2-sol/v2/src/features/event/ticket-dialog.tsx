'use client';

import { QrCode } from 'lucide-react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTrigger } from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';
import { DialogHeading } from './dialog-heading';

export type TicketDetails = Pick<EventTicket, 'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'>;

const iconButtonClass = 'size-11 md:size-10';

export function TicketDialog({ ticket }: { ticket: TicketDetails }) {
  return (
    <Dialog>
      <DialogTrigger
        render={<Button className={iconButtonClass} variant="secondary" size="icon" />}
        aria-label="Ticket QR Code"
        title="Ticket QR Code"
      >
        <QrCode aria-hidden="true" size={18} />
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeading title="Ticket QR Code" />
        <div className="rounded-xl border border-dashed border-[rgba(19,21,23,0.14)] bg-white">
          <div className="grid justify-items-center gap-3 px-4 pt-5 pb-4">
            <div className="rounded-lg border border-neutral-200 bg-white p-3">
              <Image
                src={ticket.qrCodeImageUrl}
                width={200}
                height={200}
                unoptimized
                alt="Ticket QR Code"
                className="aspect-square h-auto max-w-full object-contain"
              />
            </div>
            <p className="text-center text-base font-semibold tracking-tight">{ticket.eventTitle}</p>
          </div>
          <dl className="grid grid-cols-2 gap-3 border-t border-dashed border-[rgba(19,21,23,0.14)] px-4 py-3 text-sm">
            <div className="min-w-0">
              <dt className="text-[var(--text-secondary)]">Name</dt>
              <dd className="truncate font-medium" title={ticket.attendeeName}>{ticket.attendeeName}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[var(--text-secondary)]">Email</dt>
              <dd className="truncate font-medium" title={ticket.attendeeEmail}>{ticket.attendeeEmail}</dd>
            </div>
          </dl>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AppleWalletDialog() {
  return (
    <Dialog>
      <DialogTrigger
        render={<Button className={iconButtonClass} variant="secondary" size="icon" />}
        aria-label="Apple Wallet"
        title="Apple Wallet"
      >
        <Image src="/images/apple-wallet.svg" width={24} height={24} alt="" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeading title="Apple Wallet" />
        <DialogDescription>Use your Ticket QR Code to check in. An Apple Wallet pass is unavailable for this event.</DialogDescription>
      </DialogContent>
    </Dialog>
  );
}
