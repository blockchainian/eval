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
import Image from 'next/image';
import { useState } from 'react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import type { ViewerProfile } from '@/types/event';

export interface EventNavigationProps {
  viewer: Pick<
    ViewerProfile,
    'name' | 'avatarUrl' | 'clockDisplay' | 'unreadNotifications'
  >;
}

const PRIMARY_NAV_ITEMS = [
  { label: 'Events', href: '#events', icon: Ticket },
  { label: 'Calendars', href: '#calendars', icon: Calendar },
  { label: 'Discover', href: '#discover', icon: Compass },
] as const;

export function EventNavigation({ viewer }: EventNavigationProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <header className="w-full">
      <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between px-4 md:px-5">
        <div className="flex items-center gap-2 md:gap-0">
          <button
            type="button"
            aria-label="Open navigation menu"
            aria-expanded={isMobileMenuOpen}
            onClick={() => setIsMobileMenuOpen(true)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#5c6168] transition-colors hover:bg-black/5 hover:text-[#131517] md:hidden"
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>

          <BrandSparkleMark />

          <nav
            aria-label="Primary"
            className="hidden items-center gap-5 md:ml-6 md:flex xl:ml-[242px]"
          >
            {PRIMARY_NAV_ITEMS.map((navItem) => {
              const NavIcon = navItem.icon;

              return (
                <a
                  key={navItem.label}
                  href={navItem.href}
                  className="flex items-center gap-1.5 whitespace-nowrap text-[13.5px] font-medium text-[#5c6168] transition-colors hover:text-[#131517]"
                >
                  <NavIcon className="size-3.5 stroke-[1.75]" aria-hidden="true" />
                  <span>{navItem.label}</span>
                </a>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-3.5 md:flex">
          <span className="whitespace-nowrap text-[13px] text-[#5c6168]">
            {viewer.clockDisplay}
          </span>

          <a
            href="#create-event"
            className="whitespace-nowrap text-[13px] font-medium text-[#5c6168] transition-colors hover:text-[#131517]"
          >
            Create Event
          </a>

          <button
            type="button"
            aria-label="Search events"
            className="inline-flex size-8 items-center justify-center rounded-full text-[#5c6168] transition-colors hover:bg-black/5 hover:text-[#131517]"
          >
            <Search className="size-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label="Notifications"
            className="inline-flex size-8 items-center justify-center rounded-full text-[#5c6168] transition-colors hover:bg-black/5 hover:text-[#131517]"
          >
            <Bell className="size-4" aria-hidden="true" />
            {viewer.unreadNotifications > 0 ? (
              <span className="sr-only">
                {viewer.unreadNotifications} unread notifications
              </span>
            ) : null}
          </button>

          <Image
            src={viewer.avatarUrl}
            alt={viewer.name}
            width={26}
            height={26}
            className="size-[26px] rounded-full object-cover"
          />
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <Image
            src={viewer.avatarUrl}
            alt={viewer.name}
            width={26}
            height={26}
            className="size-[26px] rounded-full object-cover"
          />
        </div>
      </div>

      <Dialog open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
        <DialogContent className="w-[min(calc(100vw-2rem),22rem)] rounded-2xl bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <DialogTitle className="text-[16px] font-semibold text-[#131517]">
              Navigation
            </DialogTitle>

            <DialogClose
              aria-label="Close navigation menu"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#5c6168] transition-colors hover:bg-black/5 hover:text-[#131517]"
            >
              <X className="size-5" aria-hidden="true" />
            </DialogClose>
          </div>

          <DialogDescription className="sr-only">
            Primary navigation links and viewer profile summary.
          </DialogDescription>

          <nav aria-label="Mobile navigation" className="mt-3 flex flex-col gap-2">
            {PRIMARY_NAV_ITEMS.map((navItem) => {
              const NavIcon = navItem.icon;

              return (
                <a
                  key={navItem.label}
                  href={navItem.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-[14px] font-medium text-[#131517] transition-colors hover:bg-black/5"
                >
                  <NavIcon
                    className="size-4 text-[#5c6168]"
                    aria-hidden="true"
                  />
                  <span>{navItem.label}</span>
                </a>
              );
            })}

            <a
              href="#create-event"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-[14px] font-medium text-[#131517] transition-colors hover:bg-black/5"
            >
              <Plus className="size-4 text-[#5c6168]" aria-hidden="true" />
              <span>Create Event</span>
            </a>
          </nav>

          <div className="mt-4 flex items-center gap-3 border-t border-black/10 pt-4">
            <Image
              src={viewer.avatarUrl}
              alt={viewer.name}
              width={32}
              height={32}
              className="size-8 rounded-full object-cover"
            />

            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold text-[#131517]">
                {viewer.name}
              </p>
              <p className="text-[12px] text-[#5c6168]">{viewer.clockDisplay}</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </header>
  );
}

function BrandSparkleMark() {
  return (
    <span className="inline-flex items-center justify-center" aria-hidden="true">
      <svg
        viewBox="0 0 16 16"
        fill="currentColor"
        className="size-4 text-[#878c94]"
      >
        <path d="M8 0.5C8.35 4.45 11.55 7.65 15.5 8C11.55 8.35 8.35 11.55 8 15.5C7.65 11.55 4.45 8.35 0.5 8C4.45 7.65 7.65 4.45 8 0.5Z" />
      </svg>
    </span>
  );
}
