import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import Image from 'next/image';
import {
  Dialog,
  DialogBackdrop,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';

export function TicketDialog({ ticket }: { ticket: EventTicket }) {
  return (
    <Dialog>
      <DialogTrigger
        aria-label="Show ticket QR code"
        className="grid size-11 shrink-0 place-items-center rounded-lg bg-[#f0eff2] text-[#5c6168] hover:bg-neutral-200 md:size-[30px]"
      >
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">
          <path
            d="M2.25 6.5V5a2.75 2.75 0 0 1 2.75-2.75h1.5m3 0H11A2.75 2.75 0 0 1 13.75 5v1.5m0 3V11A2.75 2.75 0 0 1 11 13.75H9.5m-3 0H5A2.75 2.75 0 0 1 2.25 11V9.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M5 5h2.4v2.4H5zm3.6 0H11v2.4H8.6zM5 8.6h2.4V11H5zm3.6 0H11V11z"
            fill="currentColor"
          />
        </svg>
      </DialogTrigger>

      <DialogPortal>
        <DialogBackdrop className="bg-[#bdbdbd]/65 backdrop-blur-[0.5px] backdrop-saturate-[69%] motion-reduce:transition-none" />
        <BaseDialog.Popup className="fixed top-[min(15dvh,max(1rem,50dvh-216px))] left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[min(340px,100vw-2rem)] -translate-x-1/2 overflow-y-auto rounded-2xl bg-[#f9f9f9]/95 shadow-[0_30px_50px_rgba(0,0,0,0.12),0_6px_14px_rgba(0,0,0,0.14)] backdrop-blur-xl outline-none">
          <div className="px-7 pt-7 pb-[13px]">
            <div className="grid h-[276px] place-items-center rounded-2xl border-2 border-dashed border-black/[0.065] bg-white/20">
              <Image
                src={ticket.qrCodeImageUrl}
                alt="Ticket QR code"
                width={200}
                height={200}
                unoptimized
                className="mix-blend-multiply"
              />
            </div>

            <DialogTitle className="mt-[18px] text-lg/6 font-bold text-inherit">
              {ticket.eventTitle}
            </DialogTitle>
          </div>

          <dl className="grid grid-cols-2 gap-2 border-t-2 border-dotted border-black/[0.065] px-7 pt-[13px] pb-4 text-[13px]/[18px] font-medium">
            <div>
              <dt>Name</dt>
              <dd
                className="mt-0.5 truncate text-base/[22px] font-semibold tracking-tight"
                title={ticket.attendeeName}
              >
                {ticket.attendeeName}
              </dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd
                className="mt-0.5 truncate text-base/[22px] font-semibold tracking-tight"
                title={ticket.attendeeEmail}
              >
                {ticket.attendeeEmail}
              </dd>
            </div>
          </dl>
        </BaseDialog.Popup>
      </DialogPortal>
    </Dialog>
  );
}
