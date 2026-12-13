import Image from 'next/image';
import Link from 'next/link';
import { Bell, Calendar, Compass, Search, Ticket } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { MobileNavMenu } from '@/features/navigation/mobile-nav-menu';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';

interface TopNavBarProps {
  viewer: ViewerProfile;
}

export function TopNavBar({ viewer }: TopNavBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface-canvas)]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2 md:gap-6">
          <Link
            href="/"
            aria-label="Home"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-[var(--text-primary)] transition-colors hover:bg-black/5 md:size-9"
          >
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              className="size-[18px]"
              aria-hidden="true"
            >
              <path d="M10 1.25c.55 4.45 4.3 8.2 8.75 8.75-4.45.55-8.2 4.3-8.75 8.75-.55-4.45-4.3-8.2-8.75-8.75C5.7 9.45 9.45 5.7 10 1.25Z" />
            </svg>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            <Link
              href="/"
              aria-current="page"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-black/[0.04]"
            >
              <Ticket className="size-4 text-[var(--text-primary)]" aria-hidden="true" />
              <span>Events</span>
            </Link>

            <Link
              href="#calendars"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)]"
            >
              <Calendar className="size-4" aria-hidden="true" />
              <span>Calendars</span>
            </Link>

            <Link
              href="#discover"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)]"
            >
              <Compass className="size-4" aria-hidden="true" />
              <span>Discover</span>
            </Link>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2 md:gap-2.5">
          <span className="hidden text-xs font-medium text-[var(--text-secondary)] tabular-nums lg:inline">
            {viewer.clockDisplay}
          </span>

          <Link
            href="#create-event"
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'sm' }),
              'hidden h-8 px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] md:inline-flex',
            )}
          >
            Create Event
          </Link>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Search"
            className="size-11 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] md:size-8 md:rounded-lg"
          >
            <Search className="size-4" aria-hidden="true" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Notifications"
            className="relative size-11 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] md:size-8 md:rounded-lg"
          >
            <Bell className="size-4" aria-hidden="true" />
            {viewer.unreadNotifications > 0 && (
              <span
                aria-hidden="true"
                className="absolute top-2 right-2 size-2 rounded-full bg-[var(--accent-event)] md:top-1.5 md:right-1.5"
              />
            )}
          </Button>

          <div className="flex size-11 items-center justify-center md:size-8">
            <Image
              src={viewer.avatarUrl}
              alt={viewer.name}
              width={28}
              height={28}
              className="size-7 rounded-full object-cover ring-1 ring-black/10"
            />
          </div>

          <MobileNavMenu clockDisplay={viewer.clockDisplay} />
        </div>
      </div>
    </header>
  );
}
