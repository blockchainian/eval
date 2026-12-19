import { Bell, CalendarDays, Compass, Search, Ticket } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { MobileNavMenu } from '@/features/event-detail/mobile-nav-menu';
import type { ViewerProfile } from '@/types/event';

interface TopNavProps {
  viewer: ViewerProfile;
}

const PRIMARY_NAV_ITEMS = [
  { label: 'Events', href: '/', icon: Ticket, active: true },
  { label: 'Calendars', href: '#calendars', icon: CalendarDays, active: false },
  { label: 'Discover', href: '#discover', icon: Compass, active: false },
] as const;

export function TopNav({ viewer }: TopNavProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface-canvas)]/88 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-4 sm:px-6">
        <div className="flex items-center gap-2 md:gap-5">
          <Link
            href="/"
            aria-label="Home"
            className="inline-flex size-11 items-center justify-center rounded-lg text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-control)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:size-9"
          >
            <svg
              viewBox="0 0 24 24"
              className="size-5 fill-current"
              aria-hidden="true"
            >
              <path d="M12 2.5C12.7 8.1 15.9 11.3 21.5 12C15.9 12.7 12.7 15.9 12 21.5C11.3 15.9 8.1 12.7 2.5 12C8.1 11.3 11.3 8.1 12 2.5Z" />
            </svg>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={item.active ? 'page' : undefined}
                  className={
                    item.active
                      ? 'inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-control)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none'
                      : 'inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none'
                  }
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 md:gap-2.5">
          <span className="hidden text-xs font-medium tabular-nums text-[var(--text-secondary)] md:inline">
            {viewer.clockDisplay}
          </span>

          <a
            href="#create-event"
            className="hidden h-9 items-center rounded-lg px-2.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:inline-flex"
          >
            Create Event
          </a>

          <button
            type="button"
            aria-label="Search"
            className="inline-flex size-11 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:size-9"
          >
            <Search className="size-[18px]" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label="Notifications"
            className="relative inline-flex size-11 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:size-9"
          >
            <Bell className="size-[18px]" aria-hidden="true" />
            {viewer.unreadNotifications > 0 && (
              <span
                className="absolute top-2.5 right-2.5 size-2 rounded-full bg-[var(--accent-event)]"
                aria-hidden="true"
              />
            )}
          </button>

          <div className="inline-flex size-11 items-center justify-center md:size-8">
            <Image
              src={viewer.avatarUrl}
              alt={viewer.name}
              width={28}
              height={28}
              className="size-7 rounded-full border border-[var(--border-subtle)] object-cover"
            />
          </div>

          <MobileNavMenu clockDisplay={viewer.clockDisplay} />
        </div>
      </div>
    </header>
  );
}
