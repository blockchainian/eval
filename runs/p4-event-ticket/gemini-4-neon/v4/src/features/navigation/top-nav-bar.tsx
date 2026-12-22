import { Bell, Calendar, Compass, Search, Ticket } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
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
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Brand & primary navigation */}
        <div className="flex min-w-0 items-center gap-2 md:gap-5">
          <Link
            href="/"
            aria-label="Home"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-control)] md:min-h-9 md:min-w-9"
          >
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              className="size-5"
              aria-hidden="true"
            >
              <path d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z" />
            </svg>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 md:flex"
          >
            <Link
              href="/"
              aria-current="page"
              className={cn(
                buttonVariants({ variant: 'ghost', size: 'sm' }),
                'h-8 gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-[var(--text-primary)]',
              )}
            >
              <Ticket className="size-3.5" aria-hidden="true" />
              Events
            </Link>

            <a
              href="#calendars"
              className={cn(
                buttonVariants({ variant: 'ghost', size: 'sm' }),
                'h-8 gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
              )}
            >
              <Calendar className="size-3.5" aria-hidden="true" />
              Calendars
            </a>

            <a
              href="#discover"
              className={cn(
                buttonVariants({ variant: 'ghost', size: 'sm' }),
                'h-8 gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
              )}
            >
              <Compass className="size-3.5" aria-hidden="true" />
              Discover
            </a>
          </nav>
        </div>

        {/* Viewer utilities */}
        <div className="flex shrink-0 items-center gap-2 md:gap-3">
          <span className="hidden text-[13px] font-medium tabular-nums text-[var(--text-secondary)] md:inline">
            {viewer.clockDisplay}
          </span>

          <a
            href="#create-event"
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'sm' }),
              'hidden h-8 rounded-lg px-2.5 text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] md:inline-flex',
            )}
          >
            Create Event
          </a>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Search events"
            className="min-h-11 min-w-11 rounded-full text-[var(--text-secondary)] hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] md:min-h-8 md:min-w-8 md:size-8"
          >
            <Search className="size-4" aria-hidden="true" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Notifications"
            className="min-h-11 min-w-11 rounded-full text-[var(--text-secondary)] hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] md:min-h-8 md:min-w-8 md:size-8"
          >
            <Bell className="size-4" aria-hidden="true" />
          </Button>

          <div className="relative size-8 shrink-0 overflow-hidden rounded-full ring-1 ring-[var(--border-subtle)]">
            <Image
              src={viewer.avatarUrl}
              alt={viewer.name}
              width={32}
              height={32}
              sizes="32px"
              className="size-full object-cover"
            />
          </div>

          <MobileNavMenu clockDisplay={viewer.clockDisplay} />
        </div>
      </div>
    </header>
  );
}
