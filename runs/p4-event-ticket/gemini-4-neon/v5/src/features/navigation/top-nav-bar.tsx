import {
  Bell,
  CalendarDays,
  Compass,
  Search,
  Ticket,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { MobileNavMenu } from '@/features/navigation/mobile-nav-menu';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';

export interface TopNavBarProps {
  viewer: ViewerProfile;
}

const PRIMARY_NAV_ITEMS = [
  {
    label: 'Events',
    href: '/',
    icon: Ticket,
    isActive: true,
  },
  {
    label: 'Calendars',
    href: '#calendars',
    icon: CalendarDays,
    isActive: false,
  },
  {
    label: 'Discover',
    href: '#discover',
    icon: Compass,
    isActive: false,
  },
] as const;

export function TopNavBar({ viewer }: TopNavBarProps) {
  return (
    <header className="w-full">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6">
        {/* Brand mark and desktop primary navigation */}
        <div className="flex min-w-0 items-center gap-2 md:gap-5">
          <Link
            href="/"
            aria-label="Home"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:min-h-0 md:min-w-0 md:size-8"
          >
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              className="size-4"
              aria-hidden="true"
            >
              <path d="M12 1.5C12.9 7.8 16.2 11.1 22.5 12C16.2 12.9 12.9 16.2 12 22.5C11.1 16.2 7.8 12.9 1.5 12C7.8 11.1 11.1 7.8 12 1.5Z" />
            </svg>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {PRIMARY_NAV_ITEMS.map((navItem) => {
              const NavIcon = navItem.icon;

              return (
                <Link
                  key={navItem.label}
                  href={navItem.href}
                  aria-current={navItem.isActive ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none',
                    navItem.isActive
                      ? 'font-medium text-[var(--text-primary)]'
                      : 'font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-control)]/70 hover:text-[var(--text-primary)]',
                  )}
                >
                  <NavIcon className="size-4 shrink-0" aria-hidden="true" />
                  <span>{navItem.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Viewer clock, actions, profile avatar, and mobile menu */}
        <div className="flex shrink-0 items-center gap-2 md:gap-2.5">
          <span className="hidden text-xs font-medium tabular-nums text-[var(--text-secondary)] sm:inline-block">
            {viewer.clockDisplay}
          </span>

          <Link
            href="#create-event"
            className="hidden h-8 items-center rounded-lg px-2.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)]/70 hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:inline-flex"
          >
            Create Event
          </Link>

          <button
            type="button"
            aria-label="Search"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)]/70 hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:min-h-0 md:min-w-0 md:size-8"
          >
            <Search className="size-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label="Notifications"
            className="relative inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)]/70 hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:min-h-0 md:min-w-0 md:size-8"
          >
            <Bell className="size-4" aria-hidden="true" />
            {viewer.unreadNotifications > 0 && (
              <span
                aria-hidden="true"
                className="absolute top-2.5 right-2.5 size-1.5 rounded-full bg-[var(--accent-event)] md:top-1.5 md:right-1.5"
              />
            )}
          </button>

          <div className="relative size-8 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10">
            <Image
              src={viewer.avatarUrl}
              alt={viewer.name}
              width={32}
              height={32}
              className="size-8 object-cover"
            />
          </div>

          <MobileNavMenu clockDisplay={viewer.clockDisplay} />
        </div>
      </div>
    </header>
  );
}
