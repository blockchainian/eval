import { QrCode, X } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

export function TicketPass({ ticket }: { ticket: EventTicket }) {
  return (
    <Dialog>
      <DialogTrigger
        aria-label="Ticket QR Code"
        className={buttonVariants({
          variant: 'secondary',
          size: 'icon',
          className: 'max-md:size-11',
        })}
      >
        <QrCode size={19} />
      </DialogTrigger>

      <DialogContent className="max-h-[90dvh] overflow-y-auto p-6">
        <DialogClose
          aria-label="Close ticket"
          className={buttonVariants({
            variant: 'ghost',
            size: 'icon',
            className: 'absolute top-1 right-1 max-md:size-11',
          })}
        >
          <X size={18} />
        </DialogClose>

        <div className="mx-auto mt-5 max-w-[242px] rounded-2xl border border-dashed border-[rgba(19,21,23,0.14)] p-5">
          <Image
            src={ticket.qrCodeImageUrl}
            alt="Ticket QR code"
            width={400}
            height={400}
            unoptimized
            className="h-auto w-full"
          />
        </div>
        <DialogTitle className="mt-4 text-center">{ticket.eventTitle}</DialogTitle>

        <dl className="mt-5 grid grid-cols-[2fr_3fr] gap-4 border-t border-dashed border-black/15 pt-5 text-sm">
          <div className="min-w-0">
            <dt className="text-xs text-(--text-secondary)">Name</dt>
            <dd className="mt-1 truncate font-medium">{ticket.attendeeName}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-(--text-secondary)">Email</dt>
            <dd className="mt-1 truncate font-medium" title={ticket.attendeeEmail}>
              {ticket.attendeeEmail}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
