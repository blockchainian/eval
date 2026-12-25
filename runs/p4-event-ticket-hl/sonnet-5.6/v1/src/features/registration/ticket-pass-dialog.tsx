'use client';

import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { QrCode, X } from 'lucide-react';
import Image from 'next/image';
import { Dialog, DialogBackdrop, DialogClose, DialogPortal, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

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
        <QrCode aria-hidden className="size-3.5" />
      </DialogTrigger>

      <DialogPortal>
        {/* Lighter and sharper than the shared backdrop, so the page stays readable behind the pass */}
        <DialogBackdrop className="bg-black/[0.13] backdrop-blur-none" />
        <BaseDialog.Popup className="fixed top-[max(1rem,15vh)] left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[min(calc(100vw-2rem),340px)] -translate-x-1/2 overflow-y-auto rounded-2xl bg-card shadow-2xl ring-1 ring-black/5 outline-none transition-all duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
          {/* QR code */}
          <div className="px-7 pt-7">
            <div className="flex aspect-[283/276] items-center justify-center rounded-2xl border-2 border-dashed border-line">
              <Image
                src={qrCodeImageUrl}
                alt="Ticket QR code for check-in"
                width={200}
                height={200}
                className="size-[200px]"
              />
            </div>
            <DialogTitle className="mt-4 text-lg leading-7 text-ink">{eventTitle}</DialogTitle>
          </div>

          {/* Attendee */}
          <dl className="mt-3 grid grid-cols-2 gap-1.5 border-t-2 border-dotted border-line px-7 pt-3.5 pb-4">
            <div className="min-w-0">
              <dt className="text-[13px] leading-[18px] text-ink">Name</dt>
              <dd className="truncate text-base leading-6 font-medium text-ink">{attendeeName}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[13px] leading-[18px] text-ink">Email</dt>
              <dd title={attendeeEmail} className="truncate text-base leading-6 font-medium text-ink">
                {attendeeEmail}
              </dd>
            </div>
          </dl>

          {/* Touch screens need a visible way out; desktop uses Escape or the backdrop */}
          <DialogClose
            aria-label="Close ticket"
            className="absolute top-1 right-1 flex size-11 items-center justify-center rounded-full text-soft outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:sr-only"
          >
            <X aria-hidden className="size-4" />
          </DialogClose>
        </BaseDialog.Popup>
      </DialogPortal>
    </Dialog>
  );
}
