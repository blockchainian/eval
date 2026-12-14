import { Bell, Calendar, Compass, Search, Ticket } from 'lucide-react';
import Image from 'next/image';
import { MobileNavMenu } from '@/features/event-detail/mobile-nav-menu';
import type { ViewerProfile } from '@/types/event';

interface TopNavProps {
  viewer: ViewerProfile;
}

const PRIMARY_LINKS = [
  { label: 'Events', href: '#events', icon: Ticket },
  { label: 'Calendars', href: '#calendars', icon: Calendar },
  { label: 'Discover', href: '#discover', icon: Compass },
] as const;

function BrandSparkleIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className="size-4 text-[var(--text-tertiary)]"
      aria-hidden="true"
    >
      <path d="M10 1.5C10.45 6.2 13.8 9.55 18.5 10C13.8 10.45 10.45 13.8 10 18.5C9.55 13.8 6.2 10.45 1.5 10C6.2 9.55 9.55 6.2 10 1.5Z" />
    </svg>
  );
}

export function TopNav({ viewer }: TopNavProps) {
  return (
    <header className="w-full">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-4">
          <a
            href="#top"
            aria-label="Home"
            className="inline-flex size-11 items-center justify-center rounded-lg transition-colors hover:bg-black/[0.04] md:size-8"
          >
            <BrandSparkleIcon />
          </a>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-6 md:ml-16 md:flex lg:ml-40"
          >
            {PRIMARY_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.label}
                  href={item.href}
                  className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[13.5px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                >
                  <Icon className="size-3.5 text-[var(--text-tertiary)]" aria-hidden="true" />
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 md:gap-3.5">
          <span className="hidden text-[13px] font-medium text-[var(--text-tertiary)] tabular-nums md:inline">
            {viewer.clockDisplay}
          </span>

          <a
            href="#create-event"
            className="hidden rounded-md px-1.5 py-1 text-[13.5px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] md:inline-flex"
          >
            Create Event
          </a>

          <button
            type="button"
            aria-label="Search events"
            className="hidden size-8 items-center justify-center rounded-full text-[var(--text-tertiary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] md:inline-flex"
          >
            <Search className="size-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label="Notifications"
            className="relative hidden size-8 items-center justify-center rounded-full text-[var(--text-tertiary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] md:inline-flex"
          >
            <Bell className="size-4" aria-hidden="true" />
            {viewer.unreadNotifications > 0 ? (
              <span className="absolute top-1 right-1 size-2 rounded-full bg-[var(--accent-event)]" />
            ) : null}
          </button>

          <div className="relative size-7 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10">
            <Image
              src={viewer.avatarUrl}
              alt={viewer.name}
              width={28}
              height={28}
              className="size-full object-cover"
            />
          </div>

          <MobileNavMenu
            clockDisplay={viewer.clockDisplay}
            viewerName={viewer.name}
            unreadNotifications={viewer.unreadNotifications}
          />
        </div>
      </div>
    </header>
  );
}
