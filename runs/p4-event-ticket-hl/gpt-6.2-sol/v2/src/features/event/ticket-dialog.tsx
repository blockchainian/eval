'use client';

import Image from 'next/image';
import { ScanQrCode, X } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

export function TicketDialog({ title, name, email, imageUrl }: {
  title: string;
  name: string;
  email: string;
  imageUrl: string;
}) {
  return (
    <Dialog>
      <DialogTrigger aria-label="Show ticket QR code" className={buttonVariants({ variant: 'secondary', size: 'icon', className: 'registration-action ticket-trigger' })}>
        <ScanQrCode size={17} />
      </DialogTrigger>
      <DialogContent className="ticket-dialog" backdropClassName="ticket-backdrop">
        <DialogClose aria-label="Close ticket" className="ticket-close"><X size={16} /></DialogClose>
        <div className="ticket-code">
          <Image src={imageUrl} alt="Ticket QR code" width={200} height={200} />
        </div>
        <DialogTitle className="ticket-title">{title}</DialogTitle>
        <dl className="ticket-details">
          <div><dt>Name</dt><dd title={name}>{name}</dd></div>
          <div><dt>Email</dt><dd title={email}>{email}</dd></div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
