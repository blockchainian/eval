'use client';

import { useState } from 'react';
import { Calendar, Compass, Menu, PlusCircle, Ticket, X } from 'lucide-react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { ViewerProfile } from '@/types/event';

interface MobileNavMenuProps {
  viewer: ViewerProfile;
}

const MOBILE_NAV_LINKS = [
  { href: '#events', label: 'Events', Icon: Ticket },
  { href: '#calendars', label: 'Calendars', Icon: Calendar },
  { href: '#discover', label: 'Discover', Icon: Compass },
  { href: '#create-event', label: 'Create Event', Icon: PlusCircle },
] as const;

export function MobileNavMenu({ viewer }: MobileNavMenuProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <Dialog open={isMenuOpen} onOpenChange={setIsMenuOpen}>
      <DialogTrigger
        type="button"
        aria-label="Open navigation menu"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#5c6168] transition-colors hover:bg-neutral-200/60 hover:text-[#131517] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none"
      >
        <Menu className="size-5" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),22rem)] p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle className="text-base font-semibold text-[#131517]">
              Navigation
            </DialogTitle>
            <DialogDescription className="mt-0.5 text-xs text-[#5c6168] tabular-nums">
              {viewer.name} · {viewer.clockDisplay}
            </DialogDescription>
          </div>

          <DialogClose
            type="button"
            aria-label="Close navigation menu"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-[#5c6168] transition-colors hover:bg-neutral-100 hover:text-[#131517] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none"
          >
            <X className="size-5" aria-hidden="true" />
          </DialogClose>
        </div>

        <nav aria-label="Mobile navigation" className="mt-4 flex flex-col gap-2">
          {MOBILE_NAV_LINKS.map(({ href, label, Icon }) => (
            <a
              key={href}
              href={href}
              onClick={() => {
                setIsMenuOpen(false);
              }}
              className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#131517] transition-colors hover:bg-[#f3f5f7] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none"
            >
              <Icon className="size-4 shrink-0 text-[#5c6168]" aria-hidden="true" />
              <span>{label}</span>
            </a>
          ))}
        </nav>
      </DialogContent>
    </Dialog>
  );
}
