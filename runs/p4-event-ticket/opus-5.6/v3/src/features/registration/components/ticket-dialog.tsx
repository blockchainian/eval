'use client';

import Image from 'next/image';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface TicketDialogProps {
  eventTitle: string;
  attendeeName: string;
  attendeeEmail: string;
  qrCodeImageUrl: string;
}

export function TicketDialog({
  eventTitle,
  attendeeName,
  attendeeEmail,
  qrCodeImageUrl,
}: TicketDialogProps) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button variant="soft" size="compact-icon" aria-label="Show ticket QR code" />
        }
      >
        <TicketQrIcon />
      </DialogTrigger>

      <DialogContent className="top-[15dvh] max-h-[80dvh] w-[min(calc(100vw-2rem),340px)] translate-y-0 p-0">
        {/* QR code and event title */}
        <div className="px-7 pt-7 pb-3">
          <div className="flex h-[276px] items-center justify-center rounded-2xl border-2 border-dashed border-[#e7e7e7]">
            <Image
              src={qrCodeImageUrl}
              alt={`Ticket QR code for ${attendeeName}`}
              width={200}
              height={200}
            />
          </div>

          <DialogTitle className="mt-[18px] text-[18px]/6 font-semibold text-primary">
            {eventTitle}
          </DialogTitle>
        </div>

        {/* Attendee details below the ticket perforation */}
        <dl className="grid grid-cols-[minmax(0,146fr)_minmax(0,138fr)] border-t-2 border-dotted border-[#e7e7e7] px-7 pt-[13px] pb-4 tracking-[-0.015em]">
          <TicketDetail label="Name" detail={attendeeName} />
          <TicketDetail label="Email" detail={attendeeEmail} />
        </dl>

        <DialogClose className="sr-only">Close ticket</DialogClose>
      </DialogContent>
    </Dialog>
  );
}

function TicketDetail({ label, detail }: { label: string; detail: string }) {
  return (
    <div>
      <dt className="text-[13px]/5">{label}</dt>
      <dd className="truncate text-base font-medium" title={detail}>
        {detail}
      </dd>
    </div>
  );
}

function TicketQrIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    >
      {/* Scanner frame corners */}
      <path d="M2 6V4.5A2.5 2.5 0 0 1 4.5 2H6M10 2h1.5A2.5 2.5 0 0 1 14 4.5V6M14 10v1.5a2.5 2.5 0 0 1-2.5 2.5H10M6 14H4.5A2.5 2.5 0 0 1 2 11.5V10" />

      {/* QR modules */}
      <g fill="currentColor" stroke="none">
        <rect x="4.6" y="4.6" width="2.8" height="2.8" rx="0.6" />
        <rect x="8.6" y="4.6" width="2.8" height="2.8" rx="0.6" />
        <rect x="4.6" y="8.6" width="2.8" height="2.8" rx="0.6" />
        <rect x="8.6" y="8.6" width="1.3" height="1.3" rx="0.3" />
        <rect x="10.1" y="10.1" width="1.3" height="1.3" rx="0.3" />
      </g>
    </svg>
  );
}
