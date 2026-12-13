import Image from 'next/image';
import { QrCode, X } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Modal } from '@/components/ui/modal';
import type { EventTicket } from '@/types/event';

export function TicketPass({ ticket }: { ticket: EventTicket }) {
  return (
    <Dialog>
      <DialogTrigger className="ticket-icon qr-trigger" aria-label="Show ticket QR code" title="Show ticket QR code">
        <QrCode size={19} />
      </DialogTrigger>
      <DialogContent className="ticket-pass">
        <DialogClose className="quiet-icon modal-close" aria-label="Close ticket dialog"><X size={18} /></DialogClose>
        <div className="qr-frame">
          <Image src={ticket.qrCodeImageUrl} width={400} height={400} alt="Event check-in QR code" unoptimized loading="eager" />
        </div>
        <DialogTitle className="pass-title">{ticket.eventTitle}</DialogTitle>
        <dl className="pass-details">
          <div><dt>Name</dt><dd>{ticket.attendeeName}</dd></div>
          <div><dt>Email</dt><dd title={ticket.attendeeEmail}>{ticket.attendeeEmail}</dd></div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}

export function WalletPass({ code, date, venue }: { code: string; date: string; venue: string }) {
  return (
    <Modal
      title="Apple Wallet"
      description="Wallet export is unavailable for this event. Show your ticket QR code or check-in code at the door."
      triggerProps={{ className: 'ticket-icon', 'aria-label': 'Add to Apple Wallet', title: 'Add to Apple Wallet' }}
      trigger={<Image src="/images/apple-wallet.svg" width={21} height={21} alt="" />}
    >
      <dl className="wallet-details">
        <div><dt>Check-in code</dt><dd>{code}</dd></div>
        <div><dt>Event date</dt><dd>{date}</dd></div>
        <div><dt>Venue</dt><dd>{venue}</dd></div>
      </dl>
    </Modal>
  );
}
