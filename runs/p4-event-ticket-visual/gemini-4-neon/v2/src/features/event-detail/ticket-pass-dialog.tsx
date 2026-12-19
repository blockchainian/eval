'use client';

import Image from 'next/image';
import { QrCode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface TicketPassDialogProps {
  eventTitle: string;
  attendeeName: string;
  attendeeEmail: string;
  qrCodeImageUrl: string;
  checkInCode: string;
}

export function TicketPassDialog({
  eventTitle,
  attendeeName,
  attendeeEmail,
  qrCodeImageUrl,
  checkInCode,
}: TicketPassDialogProps) {
  return (
    <Dialog>
      <div className="flex items-center gap-2">
        <DialogTrigger
          render={
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Show ticket QR code"
              className="size-11 rounded-[10px] bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-[#dfe0e6] md:size-9"
            />
          }
        >
          <QrCode className="size-4" aria-hidden="true" />
        </DialogTrigger>

        <DialogTrigger
          render={
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Open Apple Wallet ticket pass"
              className="size-11 rounded-[10px] bg-[var(--surface-control)] hover:bg-[#dfe0e6] md:size-9"
            />
          }
        >
          <Image
            src="/images/apple-wallet.svg"
            alt=""
            width={18}
            height={15}
            className="h-[15px] w-[18px]"
            aria-hidden="true"
          />
        </DialogTrigger>
      </div>

      <DialogContent className="w-[min(calc(100vw-2rem),21.5rem)] rounded-[20px] bg-[var(--surface-elevated)] p-5 shadow-[0_24px_60px_rgba(19,21,23,0.18)] ring-1 ring-black/[0.06]">
        <DialogClose
          render={
            <button
              type="button"
              className="sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:top-3 focus-visible:right-3 focus-visible:rounded-md focus-visible:bg-neutral-100 focus-visible:px-2.5 focus-visible:py-1 focus-visible:text-xs focus-visible:font-medium focus-visible:text-neutral-900"
            />
          }
        >
          Close ticket pass
        </DialogClose>

        <div className="flex items-center justify-center rounded-[14px] border border-dashed border-neutral-200 bg-white p-5">
          <Image
            src={qrCodeImageUrl}
            alt={`Ticket QR code for ${eventTitle}`}
            width={220}
            height={220}
            className="size-[220px] max-w-full object-contain"
          />
        </div>

        <DialogTitle className="mt-4 text-[17px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
          {eventTitle}
        </DialogTitle>

        <DialogDescription className="sr-only">
          Ticket pass for {attendeeName}. Check-in code {checkInCode}.
        </DialogDescription>

        <div
          className="-mx-5 my-3.5 border-t border-dashed border-neutral-200"
          aria-hidden="true"
        />

        <div className="grid grid-cols-2 gap-4">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-[var(--text-secondary)]">
              Name
            </p>
            <p className="mt-0.5 truncate text-[14px] font-semibold text-[var(--text-primary)]">
              {attendeeName}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-[12px] font-medium text-[var(--text-secondary)]">
              Email
            </p>
            <p
              className="mt-0.5 truncate text-[14px] font-semibold text-[var(--text-primary)]"
              title={attendeeEmail}
            >
              {attendeeEmail}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
