import { QrCode } from 'lucide-react';
import Image from 'next/image';
import type { EventTicket } from '@/types/event';
import { Modal } from './modal';

export function TicketPass({ qrCodeImageUrl, eventTitle, attendeeName, attendeeEmail }: EventTicket) {
  return (
    <Modal
      title="Ticket QR Code"
      className="ticket-modal"
      trigger={
        <button type="button" className="icon-control ticket-action" aria-label="Ticket QR Code" title="Ticket QR Code">
          <QrCode size={19} aria-hidden="true" />
        </button>
      }
    >
      <div className="ticket-pass">
        <div className="ticket-main">
          <div className="qr-frame">
            <Image src={qrCodeImageUrl} width={400} height={400} unoptimized alt="Check-in QR code" />
          </div>
          <p>{eventTitle}</p>
        </div>
        <dl className="ticket-metadata">
          <div className="min-w-0"><dt>Name</dt><dd className="truncate" title={attendeeName}>{attendeeName}</dd></div>
          <div className="min-w-0"><dt>Email</dt><dd className="truncate" title={attendeeEmail}>{attendeeEmail}</dd></div>
        </dl>
      </div>
    </Modal>
  );
}
