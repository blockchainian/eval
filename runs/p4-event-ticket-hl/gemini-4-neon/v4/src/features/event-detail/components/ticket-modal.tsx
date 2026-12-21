'use client';

import { QrCode } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

interface TicketModalProps {
  ticket: Pick<
    EventTicket,
    'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl' | 'checkInCode'
  >;
}

export function TicketModal({ ticket }: TicketModalProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-label="Show ticket QR code"
        onClick={() => setOpen(true)}
        className="min-h-11 min-w-11 rounded-[9px] bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-[var(--surface-control-hover)] md:size-[34px] md:min-h-0 md:min-w-0"
      >
        <QrCode className="size-4 stroke-[1.8]" aria-hidden="true" />
      </Button>

      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-label="Open ticket pass"
        onClick={() => setOpen(true)}
        className="min-h-11 min-w-11 rounded-[9px] bg-[var(--surface-control)] hover:bg-[var(--surface-control-hover)] md:size-[34px] md:min-h-0 md:min-w-0"
      >
        <Image
          src="/images/apple-wallet.svg"
          alt=""
          width={18}
          height={15}
          className="h-[15px] w-[18px]"
        />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[min(calc(100vw-2rem),336px)] overflow-hidden rounded-[20px] bg-white p-0 shadow-[0_24px_64px_rgba(0,0,0,0.2)] ring-1 ring-black/[0.06]">
          <DialogClose
            render={
              <button
                type="button"
                aria-label="Close ticket modal"
                className="sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:top-3 focus-visible:right-3 focus-visible:z-10 focus-visible:rounded-lg focus-visible:bg-neutral-900 focus-visible:px-2.5 focus-visible:py-1 focus-visible:text-xs focus-visible:font-medium focus-visible:text-white"
              />
            }
          >
            Close
          </DialogClose>

          <div className="p-5 pb-4">
            <div className="flex items-center justify-center rounded-[14px] border border-dashed border-[#e2e4e8] bg-white p-4">
              <Image
                src={ticket.qrCodeImageUrl}
                alt={`Ticket QR code for ${ticket.eventTitle}`}
                width={240}
                height={240}
                sizes="(max-width: 767px) 220px, 240px"
                className="size-[220px] object-contain sm:size-[236px]"
              />
            </div>

            <DialogTitle className="mt-4 text-[17px] leading-[1.3] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
              {ticket.eventTitle}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Event check-in pass for {ticket.attendeeName}, check-in code{' '}
              {ticket.checkInCode}.
            </DialogDescription>
          </div>

          <div className="border-t border-dashed border-[#e5e7eb] px-5 py-4">
            <dl className="grid grid-cols-2 gap-4">
              <div className="min-w-0">
                <dt className="text-[12px] font-medium text-[var(--text-secondary)]">
                  Name
                </dt>
                <dd className="mt-0.5 truncate text-[14.5px] font-medium text-[var(--text-primary)]">
                  {ticket.attendeeName}
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="text-[12px] font-medium text-[var(--text-secondary)]">
                  Email
                </dt>
                <dd
                  title={ticket.attendeeEmail}
                  className="mt-0.5 truncate text-[14.5px] font-medium text-[var(--text-primary)]"
                >
                  {ticket.attendeeEmail}
                </dd>
              </div>
            </dl>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
