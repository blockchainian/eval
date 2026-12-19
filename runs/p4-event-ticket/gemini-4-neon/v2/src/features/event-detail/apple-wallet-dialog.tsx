'use client';

import { X } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { cn } from '@/utils/cn';

interface AppleWalletDialogProps {
  eventTitle: string;
  checkInCode: string;
}

export function AppleWalletDialog({
  eventTitle,
  checkInCode,
}: AppleWalletDialogProps) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Add to Apple Wallet"
            className="size-11 rounded-lg bg-[var(--surface-control)] hover:bg-neutral-200/90 md:size-9"
          />
        }
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/apple-wallet.svg"
          alt=""
          width={20}
          height={17}
          className="h-[17px] w-5"
        />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),22rem)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>Apple Wallet Pass</DialogTitle>
            <DialogDescription className="mt-1">
              Keep your pass for {eventTitle} ready for check-in.
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close Apple Wallet dialog"
                className="size-8 shrink-0"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-3">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Check-in code
          </p>
          <p className="mt-0.5 font-mono text-sm font-semibold text-[var(--text-primary)]">
            {checkInCode}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <a
            href="/api/calendar"
            download
            className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }))}
          >
            Download Calendar
          </a>
          <DialogClose
            render={<Button type="button" variant="default" size="sm" />}
          >
            Done
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
