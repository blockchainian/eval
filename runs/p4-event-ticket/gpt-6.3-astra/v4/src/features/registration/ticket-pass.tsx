import Image from 'next/image';
import { QrCode, X } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

export function TicketPass({ ticket }: { ticket: EventTicket }) {
  return (
    <Dialog>
      <DialogTrigger
        aria-label="Ticket QR Code"
        className={buttonVariants({ variant: 'secondary', size: 'icon', className: 'max-md:size-11' })}
      >
        <QrCode size={19} />
      </DialogTrigger>

      <DialogContent className="max-h-[92dvh] overflow-auto pt-12">
        <DialogClose aria-label="Close ticket" className="absolute top-1 right-1 grid size-11 place-items-center rounded-full transition-colors hover:bg-black/5">
          <X size={18} />
        </DialogClose>

        <div className="mx-auto max-w-64 rounded-2xl border border-dashed border-[rgba(19,21,23,0.14)] bg-white p-5">
          <Image
            src={ticket.qrCodeImageUrl}
            alt="Ticket QR Code"
            width={400}
            height={400}
            unoptimized
            className="h-auto w-full [image-rendering:pixelated]"
          />
        </div>
        <DialogTitle className="my-5 text-center">{ticket.eventTitle}</DialogTitle>

        <dl className="grid grid-cols-2 gap-3 border-t border-dashed border-black/15 pt-4 text-sm">
          <div className="min-w-0">
            <dt className="text-xs text-(--text-secondary)">Name</dt>
            <dd className="mt-1 truncate font-medium">{ticket.attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-(--text-secondary)">Email</dt>
            <dd className="mt-1 truncate font-medium" title={ticket.attendeeEmail}>{ticket.attendeeEmail}</dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
