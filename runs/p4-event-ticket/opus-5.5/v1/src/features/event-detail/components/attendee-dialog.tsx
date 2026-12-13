'use client';

import Image from 'next/image';
import {
  Dialog,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { AttendeeSummary } from '@/types/event';

interface AttendeeDialogProps {
  totalCount: number;
  featured: AttendeeSummary[];
  summaryText: string;
}

export function AttendeeDialog({ totalCount, featured, summaryText }: AttendeeDialogProps) {
  const othersCount = Math.max(0, totalCount - featured.length);

  return (
    <Dialog>
      <DialogTrigger
        aria-label={`See who's going: ${summaryText}`}
        className="-mx-2 flex w-[calc(100%+1rem)] cursor-pointer flex-col items-start gap-2.5 rounded-xl px-2 py-2 text-left transition-colors outline-none hover:bg-ink/[0.03] focus-visible:ring-2 focus-visible:ring-ink/30"
      >
        <span className="flex pl-1.5">
          {featured.map((person) => (
            <Image
              key={person.id}
              src={person.avatarUrl}
              alt=""
              width={28}
              height={28}
              className="-ml-1.5 size-7 rounded-full border-2 border-canvas bg-control object-cover"
            />
          ))}
        </span>
        <span className="text-sm text-ink-secondary tabular-nums">{summaryText}</span>
      </DialogTrigger>
      <DialogContent>
        <DialogCloseButton label="Close attendee list" />
        <DialogTitle className="tabular-nums">{totalCount} Going</DialogTitle>
        <DialogDescription className="mt-1">
          Featured attendees for this event.
        </DialogDescription>
        <ul className="mt-4 flex flex-col">
          {featured.map((person) => (
            <li key={person.id} className="flex items-center gap-3 border-t border-hairline py-2.5 first:border-t-0">
              <Image
                src={person.avatarUrl}
                alt=""
                width={32}
                height={32}
                className="size-8 rounded-full bg-control object-cover"
              />
              <span className="text-sm font-medium text-ink">{person.name}</span>
            </li>
          ))}
        </ul>
        {othersCount > 0 ? (
          <p className="mt-3 rounded-lg bg-card px-3 py-2.5 text-sm text-ink-secondary tabular-nums">
            And {othersCount} more {othersCount === 1 ? 'attendee' : 'attendees'}, {totalCount} going in total.
          </p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
