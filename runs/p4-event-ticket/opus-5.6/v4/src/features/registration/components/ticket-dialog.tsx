'use client';

import { X } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

type DisplayedTicket = Pick<
  EventTicket,
  'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'
>;

export function TicketDialog({ ticket }: { ticket: DisplayedTicket }) {
  return (
    <Dialog>
      <DialogTrigger
        aria-label="Show ticket QR code"
        className={buttonVariants({ variant: 'secondary', size: 'actionIcon' })}
      >
        <TicketQrIcon />
      </DialogTrigger>

      <DialogContent className="p-0">
        <div className="px-7 pt-7">
          <div className="flex h-[276px] items-center justify-center rounded-2xl border-2 border-dashed border-[#e4e4e6]">
            <Image
              src={ticket.qrCodeImageUrl}
              alt={`Ticket QR code for ${ticket.attendeeName}`}
              width={200}
              height={200}
              className="mix-blend-multiply"
            />
          </div>
          <DialogTitle className="mt-[18px] mb-3.5 text-lg leading-6 tracking-[-0.016em]">
            {ticket.eventTitle}
          </DialogTitle>
        </div>

        <dl className="grid grid-cols-[146px_minmax(0,1fr)] border-t-2 border-dotted border-[#dedede] px-7 pt-3 pb-[15px]">
          <div>
            <dt className="text-[13px] leading-4 tracking-normal">Name</dt>
            <dd className="mt-0.5 truncate font-medium">{ticket.attendeeName}</dd>
          </div>
          <div>
            <dt className="text-[13px] leading-4 tracking-normal">Email</dt>
            <dd className="mt-0.5 truncate font-medium" title={ticket.attendeeEmail}>
              {ticket.attendeeEmail}
            </dd>
          </div>
        </dl>

        {/* The design has no close icon, so it only appears for keyboard focus. */}
        <DialogClose
          aria-label="Close ticket"
          className={buttonVariants({
            variant: 'ghost',
            size: 'actionIcon',
            className: 'absolute top-0 right-0 size-11 opacity-0 focus-visible:opacity-100 md:size-11',
          })}
        >
          <X aria-hidden className="size-4" />
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}

function TicketQrIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      className="size-4"
    >
      <path d="M6 1.75H4.5A2.75 2.75 0 0 0 1.75 4.5V6M10 1.75h1.5a2.75 2.75 0 0 1 2.75 2.75V6M14.25 10v1.5a2.75 2.75 0 0 1-2.75 2.75H10M6 14.25H4.5a2.75 2.75 0 0 1-2.75-2.75V10" />
      <g fill="currentColor" stroke="none">
        <rect x="4.5" y="4.5" width="3" height="3" rx="0.75" />
        <rect x="8.75" y="4.5" width="3" height="3" rx="0.75" />
        <rect x="4.5" y="8.75" width="3" height="3" rx="0.75" />
        <rect x="8.75" y="8.75" width="1.5" height="1.5" rx="0.4" />
        <rect x="10.25" y="10.25" width="1.5" height="1.5" rx="0.4" />
      </g>
    </svg>
  );
}
