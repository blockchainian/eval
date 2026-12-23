'use client';

import Image from 'next/image';
import { TicketQrIcon } from '@/components/icons/event-icons';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

type TicketPassDialogProps = Pick<
  EventTicket,
  'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'
>;

export function TicketPassDialog({
  eventTitle,
  attendeeName,
  attendeeEmail,
  qrCodeImageUrl,
}: TicketPassDialogProps) {
  return (
    <Dialog>
      <DialogTrigger
        render={<Button variant="secondary" size="icon" />}
        aria-label="Show ticket QR code"
      >
        <TicketQrIcon width={14} height={14} />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),340px)] bg-white/85 p-0 backdrop-blur-xl">
        <div className="mx-7 mt-7 flex h-[276px] items-center justify-center rounded-2xl border-2 border-dashed border-[#e7e7e8]">
          <Image
            src={qrCodeImageUrl}
            alt="Ticket QR code"
            width={200}
            height={200}
            loading="eager"
            className="size-[200px] mix-blend-multiply"
          />
        </div>

        <DialogTitle className="mx-7 mt-4 text-lg leading-7 tracking-[-0.02em]">
          {eventTitle}
        </DialogTitle>

        <dl className="mt-[11px] grid grid-cols-2 gap-x-2 border-t-2 border-dotted border-[#e7e7e8] px-7 pt-3 pb-3.5">
          <div className="min-w-0">
            <dt className="text-[13px] leading-[18px]">Name</dt>
            <dd className="mt-0.5 truncate leading-6 font-medium">{attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[13px] leading-[18px]">Email</dt>
            <dd title={attendeeEmail} className="mt-0.5 truncate leading-6 font-medium">
              {attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
