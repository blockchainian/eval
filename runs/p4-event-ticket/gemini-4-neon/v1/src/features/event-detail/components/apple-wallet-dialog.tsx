'use client';

import Image from 'next/image';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface AppleWalletDialogProps {
  eventTitle: string;
  displayDate: string;
  displayTimeRange: string;
  venueName: string;
  venueAddress: string;
  attendeeName: string;
  checkInCode: string;
}

export function AppleWalletDialog({
  eventTitle,
  displayDate,
  displayTimeRange,
  venueName,
  venueAddress,
  attendeeName,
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
            title="Add to Apple Wallet"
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

      <DialogContent>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Image
              src="/images/apple-wallet.svg"
              alt=""
              width={24}
              height={24}
              className="size-6 shrink-0 object-contain"
            />
            <div>
              <DialogTitle>Apple Wallet Pass</DialogTitle>
              <DialogDescription className="mt-0.5">
                Ready for quick check-in at the door.
              </DialogDescription>
            </div>
          </div>

          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close Apple Wallet dialog"
                className="-mt-1 -mr-1.5"
              />
            }
          >
            <X className="size-4" />
          </DialogClose>
        </div>

        <dl className="mt-4 space-y-2.5 rounded-xl border border-[rgba(19,21,23,0.08)] bg-[#f8f8fa] p-3.5 text-sm">
          <div>
            <dt className="text-[11px] font-medium text-[#878c94]">Event</dt>
            <dd className="mt-0.5 font-medium text-[#131517]">{eventTitle}</dd>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-[11px] font-medium text-[#878c94]">Date</dt>
              <dd className="mt-0.5 text-[13px] font-medium text-[#131517] tabular-nums">
                {displayDate}
              </dd>
              <dd className="text-xs text-[#5c6168] tabular-nums">
                {displayTimeRange}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium text-[#878c94]">Venue</dt>
              <dd className="mt-0.5 text-[13px] font-medium text-[#131517]">
                {venueName}
              </dd>
              <dd className="text-xs text-[#5c6168]">{venueAddress}</dd>
            </div>
          </div>
          <div className="border-t border-[rgba(19,21,23,0.08)] pt-2.5">
            <dt className="text-[11px] font-medium text-[#878c94]">
              Attendee & Check-in Code
            </dt>
            <dd className="mt-0.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-[#131517]">
                {attendeeName}
              </span>
              <code className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-[#131517] ring-1 ring-[rgba(19,21,23,0.08)]">
                {checkInCode}
              </code>
            </dd>
          </div>
        </dl>

        <p className="mt-3 text-xs leading-relaxed text-[#5c6168]">
          On iPhone or Apple Watch, this pass syncs automatically via Safari. On
          desktop, use the QR ticket pass for check-in.
        </p>

        <div className="mt-4 flex justify-end">
          <DialogClose render={<Button type="button" variant="secondary" />}>
            Done
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
