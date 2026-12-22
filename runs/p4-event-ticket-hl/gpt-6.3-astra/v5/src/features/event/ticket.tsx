import Image from 'next/image';
import { ScanQrCode } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

export function Ticket({ ticket }: { ticket: EventTicket }) {
  return (
    <Dialog>
      <DialogTrigger aria-label="Show ticket QR code" className="event-action px-0">
        <ScanQrCode size={15} />
      </DialogTrigger>

      <DialogContent className="top-[clamp(2dvh,15vh,calc(50dvh-216px))] max-h-[96dvh] w-[min(340px,92vw)] translate-y-0 overflow-y-auto bg-white/90 p-0 shadow-[0_35px_65px_-15px_#0003,0_5px_10px_#0002] backdrop-blur-xl">
        <div className="px-7 pt-7 pb-3.5">
          <div className="flex h-[276px] items-center justify-center rounded-2xl border-2 border-dashed border-black/[.07]">
            <Image unoptimized src={ticket.qrCodeImageUrl} alt="Ticket QR code" width={200} height={200} className="mix-blend-multiply opacity-90" />
          </div>
          <DialogTitle className="mt-[18px] text-lg leading-6 font-[660]">{ticket.eventTitle}</DialogTitle>
        </div>

        <dl className="grid grid-cols-2 gap-2 border-t-2 border-dotted border-black/[.07] px-7 pt-3 pb-3.5">
          <div>
            <dt className="text-[13px]">Name</dt>
            <dd className="truncate font-[550]">{ticket.attendeeName}</dd>
          </div>
          <div>
            <dt className="text-[13px]">Email</dt>
            <dd className="truncate font-[550]" title={ticket.attendeeEmail}>{ticket.attendeeEmail}</dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
