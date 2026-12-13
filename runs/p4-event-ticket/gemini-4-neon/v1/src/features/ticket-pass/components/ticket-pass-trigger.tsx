'use client';

import { QrCode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import { TicketQrModal } from '@/features/ticket-pass/components/ticket-qr-modal';
import type { EventTicket } from '@/types/event';

interface TicketPassTriggerProps {
  ticket: EventTicket;
}

export function TicketPassTrigger({ ticket }: TicketPassTriggerProps) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Show ticket QR code"
            title="Show ticket QR code"
            className="text-[#131517]"
          />
        }
      >
        <QrCode className="size-[17px]" strokeWidth={1.9} />
      </DialogTrigger>

      <TicketQrModal ticket={ticket} />
    </Dialog>
  );
}
