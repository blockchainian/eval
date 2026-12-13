'use client';

import Image from 'next/image';
import { QrCode, X } from 'lucide-react';
import { useState } from 'react';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog';
import type { EventTicket } from '@/types/event';
import styles from './registration.module.css';

export function TicketPass({ qrCodeImageUrl, eventTitle, attendeeName, attendeeEmail }: Pick<EventTicket, 'qrCodeImageUrl' | 'eventTitle' | 'attendeeName' | 'attendeeEmail'>) {
  const [mode, setMode] = useState<'qr' | 'wallet' | null>(null);

  return (
    <Dialog open={mode !== null} onOpenChange={(open) => { if (!open) { setMode(null); } }}>
      <button className={styles.iconButton} aria-label="Ticket QR Code" title="Ticket QR Code" onClick={() => setMode('qr')}><QrCode size={17} /></button>
      <button className={styles.iconButton} aria-label="Apple Wallet" title="Apple Wallet" onClick={() => setMode('wallet')}><Image src="/images/apple-wallet.svg" alt="" width={18} height={18} /></button>
      <DialogContent className={styles.popup}>
        <div className={styles.dialogHeader}>
          <DialogTitle>{mode === 'wallet' ? 'Apple Wallet' : 'Ticket QR Code'}</DialogTitle>
          <DialogClose aria-label="Close ticket" className={styles.close}><X size={18} /></DialogClose>
        </div>
        {mode === 'wallet' && <p className={styles.detail}>Use this QR code for check-in. A Wallet download is unavailable for this event.</p>}
        <div className={styles.pass}>
          <Image src={qrCodeImageUrl} alt="Ticket QR code for check-in" width={228} height={228} unoptimized className={styles.qr} />
          <strong className={styles.passTitle}>{eventTitle}</strong>
          <dl className={styles.metadata}>
            <div><dt>Name</dt><dd>{attendeeName}</dd></div>
            <div><dt>Email</dt><dd title={attendeeEmail}>{attendeeEmail}</dd></div>
          </dl>
        </div>
      </DialogContent>
    </Dialog>
  );
}
