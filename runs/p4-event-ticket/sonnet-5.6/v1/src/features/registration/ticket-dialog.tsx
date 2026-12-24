'use client';

import { QrCode, X } from 'lucide-react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

export function TicketDialog({
  eventTitle,
  attendeeName,
  attendeeEmail,
  qrCodeImageUrl,
}: {
  eventTitle: string;
  attendeeName: string;
  attendeeEmail: string;
  qrCodeImageUrl: string;
}) {
  return (
    <Dialog>
      <DialogTrigger
        render={<Button variant="secondary" size="icon" className="max-md:size-11" />}
        aria-label="Show ticket QR code"
      >
        <QrCode aria-hidden className="size-4" />
      </DialogTrigger>

      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogTitle className="sr-only">Ticket</DialogTitle>
        <div className="flex justify-end">
          <DialogClose
            render={<Button variant="ghost" size="icon" className="max-md:size-11" />}
            aria-label="Close ticket"
          >
            <X aria-hidden className="size-4" />
          </DialogClose>
        </div>

        {/* QR code */}
        <div className="mx-auto mt-1 w-fit rounded-2xl border border-dashed border-[rgba(19,21,23,0.14)] bg-white p-4">
          <Image
            src={qrCodeImageUrl}
            alt="Ticket QR code"
            width={224}
            height={224}
            unoptimized
            className="size-56 object-contain"
          />
        </div>
        <p className="mt-4 text-center font-semibold text-neutral-950">{eventTitle}</p>

        {/* Attendee metadata */}
        <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-dashed border-[rgba(19,21,23,0.14)] pt-4 text-sm">
          <div className="min-w-0">
            <dt className="text-xs text-neutral-600">Name</dt>
            <dd className="truncate font-medium text-neutral-950">{attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-neutral-600">Email</dt>
            <dd className="truncate font-medium text-neutral-950" title={attendeeEmail}>
              {attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
