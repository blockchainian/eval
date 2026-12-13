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
import type { EventGoingSummary } from '@/types/event';

interface GoingAttendeesDialogProps {
  going: EventGoingSummary;
}

export function GoingAttendeesDialog({ going }: GoingAttendeesDialogProps) {
  const remainingCount = Math.max(0, going.totalCount - going.featured.length);

  return (
    <Dialog>
      <DialogTrigger
        render={
          <button
            type="button"
            className="group block w-full cursor-pointer rounded-xl py-1 text-left transition-opacity focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:outline-none"
          />
        }
      >
        <div className="flex items-center -space-x-2">
          {going.featured.map((attendee) => (
            <div
              key={attendee.id}
              className="relative size-8 shrink-0 overflow-hidden rounded-full bg-white ring-2 ring-[#f3f5f7] transition-transform duration-150 group-hover:scale-[1.03]"
            >
              <Image
                src={attendee.avatarUrl}
                alt={attendee.name}
                width={32}
                height={32}
                className="size-full object-cover"
              />
            </div>
          ))}
        </div>

        <p className="mt-2.5 text-[13px] leading-snug text-[#5c6168] transition-colors group-hover:text-[#131517]">
          {going.summaryText}
        </p>
      </DialogTrigger>

      <DialogContent>
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle className="tabular-nums">
              {going.totalCount} Going
            </DialogTitle>
            <DialogDescription className="mt-1">
              Featured attendees registered for this meetup.
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close attendees dialog"
                className="-mt-1 -mr-1.5"
              />
            }
          >
            <X className="size-4" />
          </DialogClose>
        </div>

        <ul className="mt-4 divide-y divide-[rgba(19,21,23,0.06)]">
          {going.featured.map((attendee) => (
            <li
              key={attendee.id}
              className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
            >
              <div className="relative size-9 shrink-0 overflow-hidden rounded-full ring-1 ring-[rgba(19,21,23,0.08)]">
                <Image
                  src={attendee.avatarUrl}
                  alt={attendee.name}
                  width={36}
                  height={36}
                  className="size-full object-cover"
                />
              </div>
              <span className="truncate text-sm font-medium text-[#131517]">
                {attendee.name}
              </span>
            </li>
          ))}
        </ul>

        {remainingCount > 0 ? (
          <p className="mt-4 rounded-xl bg-[#f8f8fa] px-3.5 py-2.5 text-xs text-[#5c6168] tabular-nums">
            Plus {remainingCount} more confirmed guests.
          </p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
