'use client';

import { QrCode } from 'lucide-react';
import Image from 'next/image';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

interface TicketPassDialogProps {
  triggerClassName: string;
  eventTitle: string;
  attendeeName: string;
  attendeeEmail: string;
  qrCodeImageUrl: string;
}

export function TicketPassDialog({
  triggerClassName,
  eventTitle,
  attendeeName,
  attendeeEmail,
  qrCodeImageUrl,
}: TicketPassDialogProps) {
  return (
    <Dialog>
      <DialogTrigger aria-label="Show ticket QR code" className={triggerClassName}>
        <QrCode className="size-4" aria-hidden />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),340px)] bg-[#fafafa] p-0 [@media(min-height:640px)]:top-[15dvh] [@media(min-height:640px)]:translate-y-0">
        {/* QR code */}
        <div className="mx-7 mt-7 flex h-[276px] items-center justify-center rounded-xl border-2 border-dashed border-(--border-subtle)">
          <Image
            src={qrCodeImageUrl}
            alt="Ticket QR code"
            width={200}
            height={200}
            className="size-[200px]"
          />
        </div>

        <DialogTitle className="mx-7 mt-[15px] text-lg leading-7">{eventTitle}</DialogTitle>

        {/* Attendee */}
        <dl className="mt-3 grid grid-cols-2 gap-2 border-t-2 border-dotted border-(--border-subtle) px-7 pt-[14px] pb-4">
          <div className="min-w-0">
            <dt className="text-xs leading-4">Name</dt>
            <dd className="truncate text-base leading-6 font-medium">{attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs leading-4">Email</dt>
            <dd title={attendeeEmail} className="truncate text-base leading-6 font-medium">
              {attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
