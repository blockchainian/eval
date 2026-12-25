'use client';

import { ScanQrCode, X } from 'lucide-react';
import Image from 'next/image';
import { useRef } from 'react';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

const ticketTriggerClass = cn(
  buttonVariants({ variant: 'secondary', size: 'icon' }),
  'size-11 bg-[#eeedf1] text-[#5c6168] md:size-[30px]',
);

type TicketPass = Pick<
  EventTicket,
  'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'
>;

export function TicketControl({ ticket }: { ticket: TicketPass }) {
  const eventTitle = useRef<HTMLHeadingElement>(null);

  return (
    <Dialog>
      <DialogTrigger aria-label="Show ticket QR code" className={ticketTriggerClass}>
        <ScanQrCode size={16} aria-hidden="true" />
      </DialogTrigger>

      <DialogContent
        backdropClassName="bg-[#bbb]/[0.63] backdrop-blur-none backdrop-grayscale-[0.3]"
        className="max-h-[calc(100dvh-2rem)] w-[min(calc(100vw-2rem),21.25rem)] overflow-auto bg-[#f8f8f8] p-0 shadow-[0_20px_32px_-10px_#0005] md:top-[clamp(1rem,15dvh,calc(100dvh-28rem))] md:translate-y-0"
        initialFocus={eventTitle}
      >
        <DialogTitle className="sr-only">Ticket QR Code</DialogTitle>
        <DialogClose
          aria-label="Close ticket"
          className={cn(
            buttonVariants({ variant: 'outline', size: 'icon' }),
            'absolute right-2 top-2 size-11 md:pointer-events-none md:opacity-0 md:focus-visible:pointer-events-auto md:focus-visible:opacity-100',
          )}
        >
          <X size={18} aria-hidden="true" />
        </DialogClose>

        <div className="px-7 pt-7">
          <div className="grid min-h-[276px] place-items-center rounded-[18px] border-2 border-dashed border-[#e7e7e7] p-5">
            <Image
              src={ticket.qrCodeImageUrl}
              alt="Ticket QR Code"
              width={200}
              height={200}
              unoptimized
            />
          </div>
          <h2
            ref={eventTitle}
            tabIndex={-1}
            className="py-4 text-lg leading-6 font-bold tracking-tight outline-none"
          >
            {ticket.eventTitle}
          </h2>
        </div>

        <dl className="grid grid-cols-2 gap-2 border-t-2 border-dotted border-[#e7e7e7] px-7 pt-3 pb-4">
          <div className="min-w-0">
            <dt className="text-[13px] leading-[18px]">Name</dt>
            <dd className="mt-0.5 text-base leading-5 font-semibold">{ticket.attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[13px] leading-[18px]">Email</dt>
            <dd
              className="mt-0.5 truncate text-base leading-5 font-semibold"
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

export function WalletControl() {
  return (
    <Dialog>
      <DialogTrigger aria-label="Apple Wallet" className={ticketTriggerClass}>
        <Image src="/images/apple-wallet.svg" alt="" width={15} height={13} />
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Apple Wallet</DialogTitle>
        <DialogDescription className="mt-2">
          Apple Wallet passes are unavailable for this event. Use your ticket QR code to check in.
        </DialogDescription>
        <DialogClose className={cn(buttonVariants({ size: 'lg' }), 'mt-4')}>
          Close
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
