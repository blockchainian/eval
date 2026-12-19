'use client';

import { QrCode, X } from 'lucide-react';
import Image from 'next/image';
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

type TicketPassDialogProps = Pick<
  EventTicket,
  'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'
> & { triggerClassName: string };

const QR_SIZE = 224;

export function TicketPassDialog({
  eventTitle,
  attendeeName,
  attendeeEmail,
  qrCodeImageUrl,
  triggerClassName,
}: TicketPassDialogProps) {
  return (
    <Dialog>
      <DialogTrigger aria-label="Show ticket QR code" className={triggerClassName}>
        <QrCode className="size-[18px]" aria-hidden="true" />
      </DialogTrigger>
      <DialogTrigger aria-label="Open Apple Wallet pass" className={triggerClassName}>
        <Image src="/images/apple-wallet.svg" alt="" width={24} height={20} className="h-5 w-6" />
      </DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),22rem)] p-4">
        <div className="flex justify-end">
          <DialogClose
            aria-label="Close ticket"
            className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'size-8 max-md:size-11' })}
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>
        <div className="mx-auto mt-1 w-fit rounded-2xl border border-dashed border-[rgba(19,21,23,0.14)] bg-elevated p-4">
          <Image
            src={qrCodeImageUrl}
            alt={`Ticket QR code for ${attendeeName}`}
            width={QR_SIZE}
            height={QR_SIZE}
            sizes={`${QR_SIZE}px`}
            quality={100}
            className="block size-56 object-contain [image-rendering:pixelated]"
          />
        </div>
        <DialogTitle className="mt-4 text-center text-[17px] font-semibold text-fg">
          {eventTitle}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Show this QR code at check-in.
        </DialogDescription>
        <hr className="my-4 border-0 border-t border-dashed border-[rgba(19,21,23,0.14)]" />
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div className="min-w-0">
            <dt className="text-fg-secondary">Name</dt>
            <dd className="truncate font-medium text-fg">{attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-fg-secondary">Email</dt>
            <dd className="truncate font-medium text-fg" title={attendeeEmail}>
              {attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
