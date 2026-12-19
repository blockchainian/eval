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

interface AppleWalletButtonProps {
  eventTitle: string;
  checkInCode: string;
}

export function AppleWalletButton({
  eventTitle,
  checkInCode,
}: AppleWalletButtonProps) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Apple Wallet"
            title="Apple Wallet"
            className="size-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-control)] hover:bg-neutral-200/80 md:size-9"
          />
        }
      >
        <Image
          src="/images/apple-wallet.svg"
          alt=""
          width={20}
          height={20}
          className="size-5 object-contain"
        />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),22rem)] p-6">
        <DialogTitle>Apple Wallet Pass</DialogTitle>
        <DialogDescription className="mt-1">
          Your pass for {eventTitle} is ready for check-in at the venue.
        </DialogDescription>

        <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-3">
          <p className="text-[11px] font-medium text-[var(--text-secondary)]">
            Check-in Code
          </p>
          <p className="mt-0.5 font-mono text-xs font-semibold text-[var(--text-primary)]">
            {checkInCode}
          </p>
        </div>

        <div className="mt-5 flex justify-end">
          <DialogClose
            render={
              <Button type="button" className="min-h-11 md:min-h-9" />
            }
          >
            Done
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
