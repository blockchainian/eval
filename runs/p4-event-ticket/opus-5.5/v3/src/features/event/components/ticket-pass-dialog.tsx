'use client';

import { QrCode, X } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cn } from '@/utils/cn';

interface TicketPassDialogProps {
  eventTitle: string;
  attendeeName: string;
  attendeeEmail: string;
  qrCodeImageUrl: string;
  triggerClassName: string;
}

const dashedLine = 'border-dashed border-[rgba(19,21,23,0.14)]';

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
        <QrCode className="size-4" aria-hidden />
      </DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),21rem)] p-4 pt-12">
        <DialogTitle className="sr-only">Ticket for {eventTitle}</DialogTitle>
        <DialogClose
          aria-label="Close ticket"
          className={cn(
            buttonVariants({ variant: 'ghost', size: 'icon' }),
            'absolute top-2 right-2 size-8 rounded-full max-md:size-11',
          )}
        >
          <X className="size-4" aria-hidden />
        </DialogClose>

        <div className={cn('mx-auto w-fit rounded-2xl border bg-white p-4', dashedLine)}>
          <Image
            src={qrCodeImageUrl}
            alt={`Check-in QR code for ${attendeeName}`}
            width={400}
            height={400}
            sizes="208px"
            unoptimized
            className="block aspect-square size-52 object-contain"
          />
        </div>
        <p className="mt-4 text-center text-base font-semibold tracking-tight text-ink">
          {eventTitle}
        </p>

        <hr className={cn('mt-4 border-t', dashedLine)} />

        <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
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
      </DialogContent>
    </Dialog>
  );
}
