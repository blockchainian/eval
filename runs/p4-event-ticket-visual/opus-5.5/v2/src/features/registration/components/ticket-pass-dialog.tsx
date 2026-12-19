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
import { cn } from '@/utils/cn';

export interface TicketPassDialogProps {
  eventTitle: string;
  attendeeName: string;
  attendeeEmail: string;
  qrCodeImageUrl: string;
  checkInCode: string;
}

const TRIGGER_CLASS_NAME = cn(
  buttonVariants({ variant: 'secondary', size: 'icon' }),
  'text-ink-secondary',
);

export function TicketPassDialog({
  eventTitle,
  attendeeName,
  attendeeEmail,
  qrCodeImageUrl,
  checkInCode,
}: TicketPassDialogProps) {
  return (
    <Dialog>
      <DialogTrigger aria-label="Show ticket QR code" className={TRIGGER_CLASS_NAME}>
        <QrCode aria-hidden className="size-[18px]" strokeWidth={1.75} />
      </DialogTrigger>
      <DialogTrigger aria-label="Add to Apple Wallet" className={TRIGGER_CLASS_NAME}>
        <Image src="/images/apple-wallet.svg" alt="" width={20} height={17} className="h-[13px] w-[15px]" />
      </DialogTrigger>

      <DialogContent className="top-[max(1rem,15vh)] w-[min(calc(100vw-2rem),21.25rem)] translate-y-0 overflow-hidden rounded-2xl bg-[#fafafa] p-0 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.28)]">
        <div className="px-7 pt-7">
          <div className="flex aspect-[281/275] items-center justify-center rounded-xl border-[1.5px] border-dashed border-ink/[0.12]">
            <Image
              src={qrCodeImageUrl}
              alt={`Ticket QR code for check-in code ${checkInCode}`}
              width={200}
              height={200}
              className="size-[72%]"
            />
          </div>
          <DialogTitle className="mt-3 text-[17px] leading-6 font-semibold text-ink">
            {eventTitle}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Show this QR code at the venue to check in.
          </DialogDescription>
        </div>

        <dl className="mt-3.5 grid grid-cols-2 gap-3 border-t-2 border-dotted border-ink/[0.08] px-7 pt-4 pb-5">
          <div className="min-w-0">
            <dt className="text-[12.5px] leading-5 text-ink">Name</dt>
            <dd className="truncate text-[15.5px] leading-6 font-medium text-ink">{attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[12.5px] leading-5 text-ink">Email</dt>
            <dd title={attendeeEmail} className="truncate text-[15.5px] leading-6 font-medium text-ink">
              {attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
