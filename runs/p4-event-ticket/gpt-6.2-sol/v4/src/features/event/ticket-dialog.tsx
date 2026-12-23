'use client';

import Image from 'next/image';
import { QrCode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CloseDialogButton, Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

type TicketPass = Pick<EventTicket, 'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'>;

export function TicketDialog({ eventTitle, attendeeName, attendeeEmail, qrCodeImageUrl }: TicketPass) {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="secondary" size="icon" className="max-md:size-11" aria-label="Ticket QR Code" />}>
        <QrCode size={18} />
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-6">
        <DialogTitle className="pr-10">Ticket QR Code</DialogTitle>
        <CloseDialogButton />

        <div className="mx-auto mt-4 w-fit rounded-2xl border border-dashed border-[rgba(19,21,23,0.14)] bg-white p-4">
          <Image src={qrCodeImageUrl} alt="Ticket QR code" width={200} height={200} unoptimized className="h-auto max-w-full" />
        </div>
        <p className="mt-4 text-center font-semibold">{eventTitle}</p>

        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-dashed border-[rgba(19,21,23,0.14)] pt-4 text-sm">
          <div className="min-w-0">
            <dt className="text-[var(--text-secondary)]">Name</dt>
            <dd className="truncate font-medium" title={attendeeName}>{attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[var(--text-secondary)]">Email</dt>
            <dd className="truncate font-medium" title={attendeeEmail}>{attendeeEmail}</dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
