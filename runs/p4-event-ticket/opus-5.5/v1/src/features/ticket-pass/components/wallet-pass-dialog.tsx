'use client';

import { Check, Copy } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface WalletPassDialogProps {
  eventTitle: string;
  checkInCode: string;
  displayDate: string;
  displayTimeRange: string;
  venueName: string;
  venueAddress: string;
}

export function WalletPassDialog({
  eventTitle,
  checkInCode,
  displayDate,
  displayTimeRange,
  venueName,
  venueAddress,
}: WalletPassDialogProps) {
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(checkInCode);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Dialog onOpenChange={() => setCopied(false)}>
      <DialogTrigger
        aria-label="Add to Apple Wallet"
        className={buttonVariants({ variant: 'secondary', size: 'icon' })}
      >
        <Image src="/images/apple-wallet.svg" alt="" width={20} height={20} className="size-5" />
      </DialogTrigger>
      <DialogContent>
        <DialogCloseButton />
        <div className="flex items-center gap-3 pr-8">
          <Image src="/images/apple-wallet.svg" alt="" width={32} height={32} className="size-8" />
          <DialogTitle>Apple Wallet Pass</DialogTitle>
        </div>
        <DialogDescription className="mt-2">
          Your pass carries the details below. Show it, or your QR ticket, at the door to check in.
        </DialogDescription>

        <dl className="mt-4 flex flex-col gap-3 rounded-xl border border-hairline bg-card p-4 text-sm">
          <div>
            <dt className="text-xs text-ink-secondary">Event</dt>
            <dd className="font-semibold text-ink">{eventTitle}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-secondary">When</dt>
            <dd className="text-ink tabular-nums">
              {displayDate}
              <span className="block text-ink-secondary">{displayTimeRange}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-secondary">Where</dt>
            <dd className="text-ink">
              {venueName}, {venueAddress}
            </dd>
          </div>
          <div className="border-t border-hairline pt-3">
            <dt className="text-xs text-ink-secondary">Check-in code</dt>
            <dd className="mt-1 flex items-center justify-between gap-2">
              <code className="min-w-0 font-mono text-[13px] font-semibold [overflow-wrap:anywhere] text-ink">
                {checkInCode}
              </code>
              <Button
                variant="ghost"
                size="icon"
                aria-label={copied ? 'Check-in code copied' : 'Copy check-in code'}
                onClick={copyCode}
                className="-my-1 -mr-2 md:size-8"
              >
                {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
              </Button>
            </dd>
          </div>
        </dl>
        <p aria-live="polite" className="sr-only">
          {copied ? 'Check-in code copied to clipboard' : ''}
        </p>
        <DialogClose render={<Button variant="secondary" className="mt-4 w-full" />}>Done</DialogClose>
      </DialogContent>
    </Dialog>
  );
}
