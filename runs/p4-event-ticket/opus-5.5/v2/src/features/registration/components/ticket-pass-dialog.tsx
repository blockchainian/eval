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
import { cn } from '@/utils/cn';

interface TicketPassDialogProps {
  eventTitle: string;
  attendeeName: string;
  attendeeEmail: string;
  qrCodeImageUrl: string;
}

const iconButtonClassName = cn(
  buttonVariants({ variant: 'secondary', size: 'icon' }),
  'rounded-full bg-control text-ink hover:bg-neutral-200',
);

export function TicketPassDialog({
  eventTitle,
  attendeeName,
  attendeeEmail,
  qrCodeImageUrl,
}: TicketPassDialogProps) {
  return (
    <Dialog>
      <DialogTrigger aria-label="Show ticket QR code" className={iconButtonClassName}>
        <QrCode className="size-[18px]" aria-hidden />
      </DialogTrigger>
      <DialogTrigger aria-label="Add ticket to Apple Wallet" className={iconButtonClassName}>
        <Image src="/images/apple-wallet.svg" alt="" width={20} height={17} className="h-[17px] w-5" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),23rem)] p-4">
        <div className="mb-3 flex items-center justify-between gap-3 pl-1">
          <DialogTitle className="text-sm">Ticket QR Code</DialogTitle>
          <DialogClose
            aria-label="Close ticket"
            className="inline-flex size-11 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-control hover:text-ink md:size-8"
          >
            <X className="size-4" aria-hidden />
          </DialogClose>
        </div>
        <DialogDescription className="sr-only">
          Show this QR code at the venue to check in.
        </DialogDescription>

        <div className="rounded-2xl border border-dashed border-[rgba(19,21,23,0.14)] p-5">
          <div className="mx-auto w-fit rounded-xl bg-white p-3 ring-1 ring-hairline">
            <Image
              src={qrCodeImageUrl}
              alt={`Ticket QR code for ${attendeeName}`}
              width={200}
              height={200}
              unoptimized
              className="block size-[200px] object-contain"
            />
          </div>
          <p className="mt-4 text-center font-semibold text-balance text-ink">{eventTitle}</p>

          <div aria-hidden className="my-4 border-t border-dashed border-[rgba(19,21,23,0.14)]" />

          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div className="min-w-0">
              <dt className="text-xs text-ink-secondary">Name</dt>
              <dd className="mt-0.5 truncate font-medium text-ink">{attendeeName}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-ink-secondary">Email</dt>
              <dd className="mt-0.5 truncate font-medium text-ink" title={attendeeEmail}>
                {attendeeEmail}
              </dd>
            </div>
          </dl>
        </div>
      </DialogContent>
    </Dialog>
  );
}
