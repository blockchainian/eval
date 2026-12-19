'use client';

import { X } from 'lucide-react';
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
            aria-label="Add to Apple Wallet"
            title="Apple Wallet"
            className="size-11 rounded-xl bg-[var(--surface-control)] hover:bg-neutral-200 md:size-9 md:rounded-lg"
          />
        }
      >
        <Image
          src="/images/apple-wallet.svg"
          alt=""
          width={20}
          height={17}
          className="h-[17px] w-[20px] object-contain"
        />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),22rem)] p-5">
        <div className="flex items-center justify-between gap-2">
          <DialogTitle>Apple Wallet Pass</DialogTitle>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close Apple Wallet dialog"
                className="size-11 rounded-full md:size-8"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <DialogDescription className="mt-2">
          Your pass for {eventTitle} is ready for check-in on iOS Wallet or via
          the ticket QR code.
        </DialogDescription>

        <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2.5">
          <p className="text-xs text-[var(--text-secondary)]">Check-in Code</p>
          <p className="mt-0.5 font-mono text-xs font-semibold text-[var(--text-primary)]">
            {checkInCode}
          </p>
        </div>

        <div className="mt-4 flex justify-end">
          <DialogClose
            render={
              <Button
                type="button"
                variant="default"
                className="min-h-11 md:min-h-0"
              />
            }
          >
            Done
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
