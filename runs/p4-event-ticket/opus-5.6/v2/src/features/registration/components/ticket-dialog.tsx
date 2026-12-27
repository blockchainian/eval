'use client';

import { ScanQrCode } from 'lucide-react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

type TicketDialogProps = Pick<
  EventTicket,
  'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'
>;

export function TicketDialog({
  eventTitle,
  attendeeName,
  attendeeEmail,
  qrCodeImageUrl,
}: TicketDialogProps) {
  return (
    <Dialog>
      <DialogTrigger
        render={<Button variant="secondary" size="icon-sm" aria-label="Show ticket QR code" />}
      >
        <ScanQrCode aria-hidden="true" className="size-4" />
      </DialogTrigger>

      <DialogContent className="top-[max(1rem,15dvh)] max-h-[calc(100dvh-2rem)] w-[min(calc(100vw-2rem),340px)] translate-y-0 overflow-y-auto bg-[#f8f8f8] p-0 max-md:top-1/2 max-md:-translate-y-1/2">
        {/* QR code and event title */}
        <div className="px-7 pt-7 pb-3.5">
          <div className="flex h-[276px] items-center justify-center rounded-2xl border-2 border-dashed border-[#e7e7e7]">
            <Image
              src={qrCodeImageUrl}
              alt={`Ticket QR code for ${eventTitle}`}
              width={200}
              height={200}
            />
          </div>

          <DialogTitle className="mt-[17px] text-lg leading-[26px] text-primary">
            {eventTitle}
          </DialogTitle>
        </div>

        {/* Attendee details */}
        <dl className="grid grid-cols-2 gap-x-3 border-t-2 border-dotted border-[#dedede] px-7 pt-3.5 pb-[15px]">
          <TicketDetail label="Name" text={attendeeName} />
          <TicketDetail label="Email" text={attendeeEmail} />
        </dl>
      </DialogContent>
    </Dialog>
  );
}

function TicketDetail({ label, text }: { label: string; text: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] leading-[18px]">{label}</dt>
      <dd title={text} className="mt-px truncate leading-6 font-medium">
        {text}
      </dd>
    </div>
  );
}
