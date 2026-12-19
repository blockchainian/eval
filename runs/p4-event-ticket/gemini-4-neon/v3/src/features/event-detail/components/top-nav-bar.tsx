import { CalendarDays, Compass, Ticket } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { MobileNavMenu } from '@/features/event-detail/components/mobile-nav-menu';
import { NavUtilityControls } from '@/features/event-detail/components/nav-utility-controls';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';

interface TopNavBarProps {
  viewer: ViewerProfile;
  eventTitle: string;
}

const PRIMARY_LINKS = [
  { label: 'Events', href: '/', icon: Ticket, active: true },
  { label: 'Calendars', href: '#calendars', icon: CalendarDays, active: false },
  { label: 'Discover', href: '#discover', icon: Compass, active: false },
] as const;

export function TopNavBar({ viewer, eventTitle }: TopNavBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-transparent bg-[var(--surface-canvas)]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2 md:gap-5">
          <Link
            href="/"
            aria-label="Home"
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'icon' }),
              'size-11 rounded-full text-[var(--text-secondary)] hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] md:size-8',
            )}
          >
            <svg
              viewBox="0 0 24 24"
              className="size-4 fill-current"
              aria-hidden="true"
            >
              <path d="M12 2L14.35 9.65L22 12L14.35 14.35L12 22L9.65 14.35L2 12L9.65 9.65L12 2Z" />
            </svg>
          </Link>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-1 md:flex"
          >
            {PRIMARY_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={item.active ? 'page' : undefined}
                  className={cn(
                    buttonVariants({ variant: 'ghost', size: 'sm' }),
                    'h-8 gap-1.5 rounded-lg px-2.5 text-[13px] font-medium',
                    item.active
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                  )}
                >
                  <Icon
                    className={cn(
                      'size-3.5',
                      item.active
                        ? 'text-[var(--text-primary)]'
                        : 'text-[var(--text-tertiary)]',
                    )}
                    aria-hidden="true"
                  />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 md:gap-3">
          <span className="hidden text-[13px] text-[var(--text-secondary)] tabular-nums lg:inline">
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

          <NavUtilityControls
            unreadNotifications={viewer.unreadNotifications}
            eventTitle={eventTitle}
          />

          <div className="relative size-8 shrink-0 overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
            <Image
              src={viewer.avatarUrl}
              alt={viewer.name}
              width={32}
              height={32}
              className="size-full object-cover"
            />
          </div>

          <MobileNavMenu
            clockDisplay={viewer.clockDisplay}
            viewerName={viewer.name}
          />
        </div>
      </div>
    </header>
  );
}
