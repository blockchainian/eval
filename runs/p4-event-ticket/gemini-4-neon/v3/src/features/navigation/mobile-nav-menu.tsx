'use client';

import {
  Bell,
  Calendar,
  Compass,
  Menu,
  Plus,
  Search,
  Ticket,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { ViewerProfile } from '@/types/event';

interface MobileNavMenuProps {
  viewer: ViewerProfile;
}

const MOBILE_NAV_LINKS = [
  { id: 'events', label: 'Events', href: '#event-details', icon: Ticket },
  { id: 'calendars', label: 'Calendars', href: '#event-details', icon: Calendar },
  { id: 'discover', label: 'Discover', href: '#event-details', icon: Compass },
  { id: 'create-event', label: 'Create Event', href: '#event-details', icon: Plus },
] as const;

export function MobileNavMenu({ viewer }: MobileNavMenuProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <Dialog open={isMenuOpen} onOpenChange={setIsMenuOpen}>
      <DialogTrigger
        aria-label="Open navigation menu"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#52575e] transition-colors hover:bg-black/5 hover:text-[#131517] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
      >
        <Menu className="size-5" strokeWidth={1.75} aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),22rem)] p-4">
        <div className="flex items-center justify-between gap-2 pb-3">
          <DialogTitle className="text-base font-semibold text-[#131517]">
            Navigation
          </DialogTitle>
          <DialogClose
            aria-label="Close navigation menu"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#5c6168] transition-colors hover:bg-neutral-100 hover:text-[#131517] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
          >
            <X className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </DialogClose>
        </div>

        <nav aria-label="Mobile navigation" className="flex flex-col gap-2">
          {MOBILE_NAV_LINKS.map((navLink) => {
            const NavIcon = navLink.icon;

            return (
              <a
                key={navLink.id}
                href={navLink.href}
                onClick={() => {
                  setIsMenuOpen(false);
                }}
                className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#131517] transition-colors hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
              >
                <NavIcon
                  className="size-4 shrink-0 text-[#5c6168]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{navLink.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="mt-3 flex flex-col gap-2 border-t border-black/8 pt-3">
          <p className="px-3 text-xs font-medium text-[#5c6168]">
            {viewer.clockDisplay}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Search events"
              onClick={() => {
                setIsMenuOpen(false);
              }}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#eeedf1] px-3 text-sm font-medium text-[#131517] transition-colors hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
            >
              <Search className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Search</span>
            </button>

            <button
              type="button"
              aria-label="Notifications"
              onClick={() => {
                setIsMenuOpen(false);
              }}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#eeedf1] px-3 text-sm font-medium text-[#131517] transition-colors hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
            >
              <Bell className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Alerts</span>
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
