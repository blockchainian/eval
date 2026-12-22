'use client';

import Image from 'next/image';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

export function AppleWalletDialog() {
  return (
    <Dialog>
      <DialogTrigger
        render={<Button variant="soft" size="responsiveIcon" aria-label="Add to Apple Wallet" />}
      >
        <Image src="/images/apple-wallet.svg" alt="" width={16} height={13} />
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Apple Wallet</DialogTitle>
        <DialogDescription className="mt-1">
          Wallet passes are not available for this event. Show your QR code at check-in instead.
        </DialogDescription>
        <DialogClose render={<Button size="lg" className="mt-4 w-full" />}>Got It</DialogClose>
      </DialogContent>
    </Dialog>
  );
}
