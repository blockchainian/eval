'use client';

import { ScanQrCode } from 'lucide-react';
import Image from 'next/image';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

interface TicketQrDialogProps {
  triggerClassName: string;
  eventTitle: string;
  attendeeName: string;
  attendeeEmail: string;
  qrCodeImageUrl: string;
}

export function TicketQrDialog({
  triggerClassName,
  eventTitle,
  attendeeName,
  attendeeEmail,
  qrCodeImageUrl,
}: TicketQrDialogProps) {
  return (
    <Dialog>
      <DialogTrigger aria-label="Show ticket QR code" className={triggerClassName}>
        <ScanQrCode aria-hidden className="size-3.5" />
      </DialogTrigger>

      <DialogContent
        backdropClassName="bg-[rgb(192_193_196/0.64)] backdrop-blur-none"
        className="w-[min(calc(100vw-2rem),21.25rem)] bg-card p-0 md:top-[max(calc(50%-7rem),14.5rem)]"
      >
        {/* QR code */}
        <div className="m-7 mb-0 flex h-[275px] items-center justify-center rounded-2xl border-2 border-dashed border-subtle p-4">
          <Image
            src={qrCodeImageUrl}
            alt={`Ticket QR code for ${attendeeName}`}
            width={200}
            height={200}
            className="h-auto max-w-full"
          />
        </div>

        <DialogTitle className="mt-4 px-7 text-lg leading-7">{eventTitle}</DialogTitle>

        {/* Attendee */}
        <dl className="mt-3 grid grid-cols-2 gap-2 border-t-2 border-dotted border-subtle px-7 pt-3 pb-4">
          <div className="min-w-0">
            <dt className="text-[13px] leading-5 text-primary">Name</dt>
            <dd className="truncate text-base font-medium">{attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[13px] leading-5 text-primary">Email</dt>
            <dd title={attendeeEmail} className="truncate text-base font-medium">
              {attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
