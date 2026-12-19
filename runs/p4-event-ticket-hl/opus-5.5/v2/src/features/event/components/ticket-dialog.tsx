'use client';

import { QrCode } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';
import { cn } from '@/utils/cn';

type TicketDialogProps = Pick<
  EventTicket,
  'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl' | 'checkInCode'
>;

const triggerClass = cn(buttonVariants({ variant: 'soft', size: 'icon-compact' }), 'rounded-md');

export function TicketDialog({
  eventTitle,
  attendeeName,
  attendeeEmail,
  qrCodeImageUrl,
  checkInCode,
}: TicketDialogProps) {
  return (
    <Dialog>
      <DialogTrigger aria-label="Show ticket QR code" className={cn(triggerClass, '[&_svg]:size-[18px]')}>
        <QrCode aria-hidden="true" strokeWidth={1.75} />
      </DialogTrigger>
      <DialogTrigger aria-label="Add to Apple Wallet" className={triggerClass}>
        <Image src="/images/apple-wallet.svg" alt="" width={18} height={15} className="h-[15px] w-[18px]" />
      </DialogTrigger>

      <DialogContent className="top-[max(1rem,15vh)] w-[min(calc(100vw-2rem),340px)] translate-y-0 overflow-hidden bg-[#fbfbfb] p-7 pb-0">
        <div className="flex aspect-[282/274] items-center justify-center rounded-xl border-[1.5px] border-dashed border-neutral-300/80 bg-elevated/60">
          <Image
            src={qrCodeImageUrl}
            alt={`Ticket QR code for ${attendeeName}, check-in code ${checkInCode}`}
            width={200}
            height={200}
            className="size-[71%]"
          />
        </div>

        <DialogTitle className="mt-6 text-lg leading-6 font-semibold text-ink">{eventTitle}</DialogTitle>
        <DialogDescription className="sr-only">
          Show this QR code at the entrance to check in.
        </DialogDescription>

        <dl className="-mx-7 mt-4 grid grid-cols-2 gap-4 border-t-[1.5px] border-dashed border-neutral-200 px-7 pt-3.5 pb-6">
          <div className="min-w-0">
            <dt className="text-[13px] font-medium text-ink">Name</dt>
            <dd className="truncate text-base font-medium text-ink">{attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[13px] font-medium text-ink">Email</dt>
            <dd className="truncate text-base font-medium text-ink" title={attendeeEmail}>
              {attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
