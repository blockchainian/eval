import Image from 'next/image';
import { QrCode, X } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

export function Ticket({ ticket, className }: { ticket: EventTicket; className: string }) {
  return (
    <>
      {['Ticket QR Code', 'Apple Wallet'].map(label => (
        <Dialog key={label}>
          <DialogTrigger aria-label={label} title={label} className={className}>
            {label === 'Apple Wallet'
              ? <Image src="/images/apple-wallet.svg" width={21} height={18} alt="" />
              : <QrCode size={18} />}
          </DialogTrigger>
          <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-3xl p-6">
            <DialogClose aria-label="Close" className="absolute top-1 right-1 grid size-9 place-items-center rounded-full hover:bg-black/5">
              <X size={18} />
            </DialogClose>
            {label === 'Apple Wallet' && (
              <p className="mt-6 text-center text-sm text-(--text-secondary)">
                Apple Wallet is unavailable. Show this code at check-in.
              </p>
            )}
            <div className="mx-auto mt-5 max-w-[248px] rounded-2xl border border-dashed border-[rgba(19,21,23,0.14)] bg-white p-5">
              <Image src={ticket.qrCodeImageUrl} alt="Ticket QR code" width={400} height={400}
                unoptimized className="h-auto w-full [image-rendering:pixelated]" />
            </div>
            <DialogTitle className="mt-5 text-center">{ticket.eventTitle}</DialogTitle>
            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-dashed border-black/15 pt-5 text-sm">
              {Object.entries({ Name: ticket.attendeeName, Email: ticket.attendeeEmail }).map(([name, value]) => (
                <div key={name} className="min-w-0">
                  <dt className="mb-1 text-xs text-(--text-secondary)">{name}</dt>
                  <dd className="min-w-0 truncate font-medium" title={value}>{value}</dd>
                </div>
              ))}
            </dl>
          </DialogContent>
        </Dialog>
      ))}
    </>
  );
}
