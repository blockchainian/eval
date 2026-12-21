import { Calendar, Compass, Ticket } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { NavUtilityControls } from '@/features/navigation/mobile-nav-menu';
import type { ViewerProfile } from '@/types/event';

interface TopNavProps {
  viewer: Pick<
    ViewerProfile,
    'name' | 'avatarUrl' | 'clockDisplay' | 'unreadNotifications'
  >;
}

const PRIMARY_NAV_ITEMS = [
  { label: 'Events', href: '/', icon: Ticket, active: true },
  { label: 'Calendars', href: '#calendars', icon: Calendar, active: false },
  { label: 'Discover', href: '#discover', icon: Compass, active: false },
] as const;

export function TopNav({ viewer }: TopNavProps) {
  return (
    <header className="w-full border-b border-[var(--border-subtle)]/70 bg-[var(--surface-canvas)]/90 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 md:px-6">
        <div className="flex min-w-0 items-center gap-6">
          <Link
            href="/"
            aria-label="Home"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[var(--text-primary)] transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:min-h-9 md:min-w-9"
          >
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z" />
            </svg>
          </Link>

          <nav aria-label="Primary" className="hidden md:block">
            <ul className="flex items-center gap-1">
              {PRIMARY_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      aria-current={item.active ? 'page' : undefined}
                      className={
                        item.active
                          ? 'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-black/[0.04]'
                          : 'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)]'
                      }
                    >
                      <Icon className="size-4 opacity-80" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden text-xs font-medium tabular-nums text-[var(--text-secondary)] sm:inline-block md:mr-1">
            {viewer.clockDisplay}
          </span>

          <Link
            href="#create-event"
            className="hidden rounded-lg px-2.5 py-1.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.04] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:inline-flex"
          >
            Create Event
          </Link>

          <NavUtilityControls
            clockDisplay={viewer.clockDisplay}
            unreadNotifications={viewer.unreadNotifications}
          />

          <div className="relative size-8 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10">
            <Image
              src={viewer.avatarUrl}
              alt={viewer.name}
              width={32}
              height={32}
              sizes="32px"
              className="size-full object-cover"
            />
          </div>
        </div>
      </div>
    </header>
  );
}
