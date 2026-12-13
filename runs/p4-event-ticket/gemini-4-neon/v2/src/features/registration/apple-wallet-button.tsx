'use client';

import Image from 'next/image';
import { X } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { cn } from '@/utils/cn';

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
        aria-label="Add to Apple Wallet"
        title="Add to Apple Wallet"
        className={cn(
          buttonVariants({ variant: 'secondary', size: 'icon' }),
          'size-11 rounded-lg bg-[var(--surface-control)] hover:bg-neutral-200/90 md:size-9',
        )}
      >
        <Image
          src="/images/apple-wallet.svg"
          alt=""
          width={20}
          height={17}
          className="h-[17px] w-5"
        />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),23rem)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <DialogTitle>Apple Wallet Pass</DialogTitle>
            <DialogDescription>
              Save your pass for {eventTitle} for quick check-in.
            </DialogDescription>
          </div>

          <DialogClose
            aria-label="Close Apple Wallet dialog"
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'icon' }),
              'size-11 shrink-0 rounded-xl md:size-8 md:rounded-lg',
            )}
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3.5">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Check-in code
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-[var(--text-primary)]">
            {checkInCode}
          </p>
        </div>

        <div className="mt-4 flex justify-end">
          <DialogClose
            className={cn(
              buttonVariants({ variant: 'default' }),
              'min-h-11 md:min-h-9',
            )}
          >
            Done
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
