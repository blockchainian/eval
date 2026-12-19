import { QrCode, X } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

const iconButton = buttonVariants({ variant: 'secondary', size: 'icon', className: 'max-md:size-11' });

export function TicketPass({ ticket }: { ticket: EventTicket }) {
  return (
    <>
      <Dialog>
        <DialogTrigger aria-label="Ticket QR Code" className={iconButton}>
          <QrCode size={19} aria-hidden />
        </DialogTrigger>
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-3xl p-6">
          <DialogClose
            className="absolute top-1 right-1 flex size-11 items-center justify-center rounded-full text-neutral-600 hover:bg-neutral-100"
            aria-label="Close ticket"
          >
            <X size={18} aria-hidden />
          </DialogClose>
          <div className="mx-auto mt-6 max-w-64 rounded-2xl border border-dashed border-[rgba(19,21,23,0.14)] bg-white p-4">
            <Image
              src={ticket.qrCodeImageUrl}
              alt="Ticket QR code"
              width={400}
              height={400}
              unoptimized
              className="h-auto w-full [image-rendering:pixelated]"
            />
          </div>
          <DialogTitle className="mt-5 text-center">{ticket.eventTitle}</DialogTitle>
          <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-dashed border-black/15 pt-5 text-sm">
            <div className="min-w-0">
              <dt className="text-xs text-(--text-secondary)">Name</dt>
              <dd className="mt-1 wrap-anywhere font-medium">{ticket.attendeeName}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-(--text-secondary)">Email</dt>
              <dd title={ticket.attendeeEmail} className="mt-1 truncate font-medium">{ticket.attendeeEmail}</dd>
            </div>
          </dl>
        </DialogContent>
      </Dialog>
      <Dialog>
        <DialogTrigger aria-label="Apple Wallet" className={iconButton}>
          <Image src="/images/apple-wallet.svg" alt="" width={22} height={18} />
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>Apple Wallet</DialogTitle>
          <DialogDescription className="my-4">
            This event has no Wallet pass. Open Ticket QR Code to check in.
          </DialogDescription>
          <DialogClose className={buttonVariants()}>Close</DialogClose>
        </DialogContent>
      </Dialog>
    </>
  );
}
