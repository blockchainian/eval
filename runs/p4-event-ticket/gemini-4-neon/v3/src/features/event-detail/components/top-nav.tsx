import {
  Bell,
  CalendarDays,
  Compass,
  Search,
  Ticket,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { MobileNavMenu } from '@/features/event-detail/components/mobile-nav-menu';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';

interface TopNavProps {
  viewer: ViewerProfile;
}

const PRIMARY_NAV = [
  { label: 'Events', href: '/', active: true, icon: Ticket },
  { label: 'Calendars', href: '#calendars', active: false, icon: CalendarDays },
  { label: 'Discover', href: '#discover', active: false, icon: Compass },
] as const;

export function TopNav({ viewer }: TopNavProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface-canvas)]/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-4 md:gap-6">
          <Link
            href="/"
            aria-label="Home"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-control)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:size-9"
          >
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              className="size-5"
              aria-hidden="true"
            >
              <path d="M12 2.25c.45 4.95 4.8 9.3 9.75 9.75-4.95.45-9.3 4.8-9.75 9.75-.45-4.95-4.8-9.3-9.75-9.75 4.95-.45 9.3-4.8 9.75-9.75Z" />
            </svg>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {PRIMARY_NAV.map(({ label, href, active, icon: Icon }) => (
              <Link
                key={label}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20',
                  active
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)]',
                )}
              >
                <Icon
                  className={cn(
                    'size-4',
                    active ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]',
                  )}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2 md:gap-3">
          <span className="hidden text-xs font-medium tabular-nums text-[var(--text-secondary)] lg:inline">
            {viewer.clockDisplay}
          </span>

          <Link
            href="#create-event"
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'sm' }),
              'hidden h-8 rounded-lg px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] md:inline-flex',
            )}
          >
            Create Event
          </Link>

          <button
            type="button"
            aria-label="Search"
            className="inline-flex size-11 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:size-8"
          >
            <Search className="size-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label="Notifications"
            className="relative inline-flex size-11 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:size-8"
          >
            <Bell className="size-4" aria-hidden="true" />
            {viewer.unreadNotifications > 0 ? (
              <span
                aria-hidden="true"
                className="absolute top-2.5 right-2.5 size-2 rounded-full bg-[var(--accent-event)] md:top-1.5 md:right-1.5"
              />
            ) : null}
          </button>

          <div className="relative size-8 shrink-0 overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
            <Image
              src={viewer.avatarUrl}
              alt={viewer.name}
              width={32}
              height={32}
              className="size-full object-cover"
            />
          </div>

          <MobileNavMenu clockDisplay={viewer.clockDisplay} />
        </div>
      </div>
    </header>
  );
}
