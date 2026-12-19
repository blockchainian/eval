'use client';

import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { ScanQrCode, X } from 'lucide-react';
import Image from 'next/image';
import { useRef } from 'react';
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';
import './dialogs.css';

type TicketDetails = Pick<EventTicket, 'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'>;

export function TicketDialog({
  ticket,
  wallet = false,
  className,
}: Readonly<{ ticket: TicketDetails; wallet?: boolean; className?: string }>) {
  const popup = useRef<HTMLDivElement>(null);

  return (
    <Dialog>
      <DialogTrigger className={className} aria-label={wallet ? 'View ticket pass' : 'Show ticket QR code'}>
        {wallet ? <Image src="/images/apple-wallet.svg" alt="" width={14} height={12} /> : <ScanQrCode aria-hidden size={15} />}
      </DialogTrigger>
      <DialogPortal>
        <DialogBackdrop className="ticket-backdrop" />
        <BaseDialog.Popup ref={popup} className="ticket-pass" initialFocus={popup}>
          <DialogClose className="ticket-close" aria-label="Close ticket">
            <X aria-hidden size={18} />
          </DialogClose>
          <div className="ticket-main">
            <div className="ticket-qr-frame">
              <Image
                src={ticket.qrCodeImageUrl}
                alt="Ticket QR code for event check-in"
                className="ticket-qr"
                width={200}
                height={200}
                unoptimized
              />
            </div>
            <DialogTitle className="ticket-title">{ticket.eventTitle}</DialogTitle>
          </div>
          <dl className="ticket-attendee">
            <div>
              <dt>Name</dt>
              <dd>{ticket.attendeeName}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd title={ticket.attendeeEmail}>{ticket.attendeeEmail}</dd>
            </div>
          </dl>
        </BaseDialog.Popup>
      </DialogPortal>
    </Dialog>
  );
}
