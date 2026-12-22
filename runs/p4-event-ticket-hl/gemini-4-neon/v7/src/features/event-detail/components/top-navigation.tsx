import { Bell, Calendar, Compass, Search, Ticket } from 'lucide-react';
import Image from 'next/image';
import { MobileNavMenu } from '@/features/event-detail/components/mobile-nav-menu';
import type { ViewerProfile } from '@/types/event';

interface TopNavigationProps {
  viewer: ViewerProfile;
}

const PRIMARY_NAV_ITEMS = [
  { label: 'Events', href: '#events', icon: Ticket },
  { label: 'Calendars', href: '#calendars', icon: Calendar },
  { label: 'Discover', href: '#discover', icon: Compass },
] as const;

export function TopNavigation({ viewer }: TopNavigationProps) {
  return (
    <header className="relative flex h-14 w-full items-center justify-between px-4 md:px-5">
      <div className="flex items-center gap-3 xl:absolute xl:left-5">
        <a
          href="#top"
          aria-label="Home"
          className="inline-flex size-11 items-center justify-center rounded-lg text-[var(--text-tertiary)] transition-colors hover:text-[var(--text-primary)] md:size-8"
        >
          <svg
            viewBox="0 0 16 16"
            fill="currentColor"
            className="size-4"
            aria-hidden="true"
          >
            <path d="M8 1.25c.35 3.15 3.6 6.4 6.75 6.75-3.15.35-6.4 3.6-6.75 6.75-.35-3.15-3.6-6.4-6.75-6.75C4.4 7.65 7.65 4.4 8 1.25Z" />
          </svg>
        </a>
      </div>

      <nav
        aria-label="Primary navigation"
        className="hidden items-center gap-6 md:flex xl:mx-auto xl:w-full xl:max-w-[928px]"
      >
        {PRIMARY_NAV_ITEMS.map(({ label, href, icon: Icon }) => (
          <a
            key={label}
            href={href}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            <Icon className="size-3.5 text-[var(--text-tertiary)]" aria-hidden="true" />
            <span>{label}</span>
          </a>
        ))}
      </nav>

      <div className="flex items-center gap-2 xl:absolute xl:right-5">
        <span className="hidden text-[13px] text-[var(--text-tertiary)] lg:inline">
          {viewer.clockDisplay}
        </span>
        <a
          href="#create-event"
          className="hidden rounded-lg px-2 py-1 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] md:inline-flex"
        >
          Create Event
        </a>
        <button
          type="button"
          aria-label="Search events"
          className="hidden size-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] md:inline-flex"
        >
          <Search className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Notifications"
          className="hidden size-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] md:inline-flex"
        >
          <Bell className="size-4" aria-hidden="true" />
        </button>
        <Image
          src={viewer.avatarUrl}
          alt={viewer.name}
          width={24}
          height={24}
          className="size-6 rounded-full object-cover ring-1 ring-black/10"
        />
        <MobileNavMenu clockDisplay={viewer.clockDisplay} />
      </div>
    </header>
  );
}
