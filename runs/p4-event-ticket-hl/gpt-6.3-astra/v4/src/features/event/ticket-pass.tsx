'use client';

import Image from 'next/image';
import { ScanQrCode } from 'lucide-react';
import type { ReactNode } from 'react';
import { Dialog, DialogTrigger, DialogContent } from '@/components/ui/dialog';

export function TicketPass({ children }: { children: ReactNode }) {
  return (
    <Dialog>
      <DialogTrigger className="action icon" aria-label="Show ticket QR code">
        <ScanQrCode size={15} />
      </DialogTrigger>
      <DialogTrigger className="action icon" aria-label="View wallet pass">
        <Image src="/images/apple-wallet.svg" alt="" width={14} height={12} />
      </DialogTrigger>
      <DialogContent className="ticket">{children}</DialogContent>
    </Dialog>
  );
}
