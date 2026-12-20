'use client';

import { Compass, CalendarDays, Menu, Plus, Ticket, X } from 'lucide-react';
import { useState } from 'react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface MobileNavMenuProps {
  clockDisplay: string;
}

export function MobileNavMenu({ clockDisplay }: MobileNavMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        type="button"
        aria-label="Open navigation menu"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#5c6168] transition-colors hover:bg-black/5 hover:text-[#131517] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:hidden"
      >
        <Menu className="size-5" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="top-4 right-4 left-auto w-[min(calc(100vw-2rem),19rem)] translate-x-0 translate-y-0 p-4">
        <div className="flex items-center justify-between border-b border-black/8 pb-3">
          <div>
            <DialogTitle className="text-[15px] font-semibold text-[#131517]">
              Navigation
            </DialogTitle>
            <DialogDescription className="mt-0.5 text-xs text-[#5c6168]">
              {clockDisplay}
            </DialogDescription>
          </div>
          <DialogClose
            type="button"
            aria-label="Close navigation menu"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#5c6168] transition-colors hover:bg-black/5 hover:text-[#131517]"
          >
            <X className="size-5" aria-hidden="true" />
          </DialogClose>
        </div>

        <nav aria-label="Mobile navigation" className="mt-3 flex flex-col gap-2">
          <a
            href="#events"
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-[#131517] transition-colors hover:bg-black/5"
          >
            <Ticket className="size-4 text-[#5c6168]" aria-hidden="true" />
            <span>Events</span>
          </a>
          <a
            href="#calendars"
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-[#131517] transition-colors hover:bg-black/5"
          >
            <CalendarDays className="size-4 text-[#5c6168]" aria-hidden="true" />
            <span>Calendars</span>
          </a>
          <a
            href="#discover"
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-[#131517] transition-colors hover:bg-black/5"
          >
            <Compass className="size-4 text-[#5c6168]" aria-hidden="true" />
            <span>Discover</span>
          </a>
          <a
            href="#create-event"
            onClick={() => setOpen(false)}
            className="mt-1 flex min-h-11 items-center gap-3 rounded-lg bg-[#eeedf1] px-3 text-sm font-medium text-[#131517] transition-colors hover:bg-[#e5e4e9]"
          >
            <Plus className="size-4 text-[#5c6168]" aria-hidden="true" />
            <span>Create Event</span>
          </a>
        </nav>
      </DialogContent>
    </Dialog>
  );
}
