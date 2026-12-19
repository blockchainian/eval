'use client';

import { QrCode } from 'lucide-react';
import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';
import { RegistrationDialog } from './registration-dialog';
import styles from './registration.module.css';

type PassDetails = Pick<EventTicket, 'eventTitle' | 'attendeeName' | 'attendeeEmail' | 'qrCodeImageUrl'>;

export function TicketPass({ eventTitle, attendeeName, attendeeEmail, qrCodeImageUrl }: PassDetails) {
  return (
    <Dialog>
      <DialogTrigger
        aria-label="Ticket QR Code"
        title="Ticket QR Code"
        className={buttonVariants({ variant: 'secondary', size: 'icon', className: styles.iconButton })}
      >
        <QrCode size={18} aria-hidden="true" />
      </DialogTrigger>
      <RegistrationDialog title="Ticket QR Code">
        <div className={styles.ticketPass}>
          <div className={styles.qrFrame}>
            <Image
              src={qrCodeImageUrl}
              alt="Event check-in QR code"
              width={400}
              height={400}
              unoptimized
              className={styles.qrImage}
            />
          </div>
          <p className={styles.ticketEvent}>{eventTitle}</p>
          <dl className={styles.ticketMetadata}>
            <div className="min-w-0">
              <dt>Name</dt>
              <dd>{attendeeName}</dd>
            </div>
            <div className="min-w-0">
              <dt>Email</dt>
              <dd className="truncate" title={attendeeEmail}>{attendeeEmail}</dd>
            </div>
          </dl>
        </div>
      </RegistrationDialog>
    </Dialog>
  );
}
