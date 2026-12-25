'use client';

import { QrCode, X } from 'lucide-react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

export function TicketPass({ title, qrCodeImageUrl, attendeeName, attendeeEmail }: {
  title: string;
  qrCodeImageUrl: string;
  attendeeName: string;
  attendeeEmail: string;
}) {
  return (
    <Dialog>
      <DialogTrigger
        aria-label="Ticket QR Code"
        title="Ticket QR Code"
        render={<Button variant="secondary" size="icon" className="size-11 md:size-9" />}
      >
        <QrCode size={18} aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <DialogTitle>Ticket QR Code</DialogTitle>
          <DialogClose
            aria-label="Close ticket"
            render={<Button variant="ghost" size="icon" className="size-11 md:size-9" />}
          >
            <X size={19} aria-hidden="true" />
          </DialogClose>
        </div>

        <div className="rounded-xl border border-dashed border-[rgba(19,21,23,0.14)]">
          <div className="grid justify-items-center gap-3 p-4">
            <div className="w-full max-w-[240px] bg-white p-3">
              <Image
                src={qrCodeImageUrl}
                alt="Ticket QR code"
                width={400}
                height={400}
                sizes="216px"
                loading="eager"
                unoptimized
                className="aspect-square h-auto w-full object-contain"
              />
            </div>
            <p className="text-center text-sm font-semibold [overflow-wrap:anywhere]">{title}</p>
          </div>

          <dl className="grid grid-cols-2 gap-3 border-t border-dashed border-[rgba(19,21,23,0.14)] p-4 text-sm">
            <div className="min-w-0">
              <dt className="text-xs text-(--text-secondary)">Name</dt>
              <dd className="mt-1 font-medium [overflow-wrap:anywhere]">{attendeeName}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-(--text-secondary)">Email</dt>
              <dd className="mt-1 truncate font-medium" title={attendeeEmail}>{attendeeEmail}</dd>
            </div>
          </dl>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function WalletPass() {
  return (
    <Dialog>
      <DialogTrigger
        aria-label="Apple Wallet"
        title="Apple Wallet"
        render={<Button variant="secondary" size="icon" className="size-11 md:size-9" />}
      >
        <Image src="/images/apple-wallet.svg" alt="" width={23} height={20} />
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Apple Wallet</DialogTitle>
        <DialogDescription className="mt-2">A Wallet pass is unavailable for this event. Use your ticket QR code at check-in.</DialogDescription>
        <div className="mt-4 flex justify-end">
          <DialogClose render={<Button size="lg" />}>Close</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
