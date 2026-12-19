import Image from 'next/image';
import { Bell, Calendar, Compass, Search, Ticket } from 'lucide-react';
import { MobileNavMenu } from '@/features/event-detail/mobile-nav-menu';
import type { ViewerProfile } from '@/types/event';

interface EventTopNavProps {
  viewer: ViewerProfile;
}

const DESKTOP_NAV_ITEMS = [
  { label: 'Events', href: '#events', icon: Ticket },
  { label: 'Calendars', href: '#calendars', icon: Calendar },
  { label: 'Discover', href: '#discover', icon: Compass },
];

export function EventTopNav({ viewer }: EventTopNavProps) {
  return (
    <header className="w-full">
      <div className="relative flex h-14 w-full items-center justify-between px-4 md:px-6">
        <div className="flex items-center gap-6">
          <a
            href="#top"
            aria-label="Luma Home"
            className="inline-flex size-11 items-center justify-center rounded-lg text-[var(--text-tertiary)] transition-colors hover:text-[var(--text-primary)] md:size-8"
          >
            <svg
              viewBox="0 0 16 16"
              fill="currentColor"
              className="size-4"
              aria-hidden="true"
            >
              <path d="M8 0.5C8.35 4.4 11.6 7.65 15.5 8C11.6 8.35 8.35 11.6 8 15.5C7.65 11.6 4.4 8.35 0.5 8C4.4 7.65 7.65 4.4 8 0.5Z" />
            </svg>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 md:flex xl:absolute xl:left-[calc(50%-470px+24px)]"
          >
            {DESKTOP_NAV_ITEMS.map(({ label, href, icon: Icon }) => (
              <a
                key={label}
                href={href}
                className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                <Icon className="size-3.5 text-[var(--text-tertiary)]" aria-hidden="true" />
                {label}
              </a>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2 md:gap-3.5">
          <span className="hidden text-[13px] font-medium text-[var(--text-tertiary)] lg:inline">
            {viewer.clockDisplay}
          </span>

          <a
            href="#create-event"
            className="hidden text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] md:inline"
          >
            Create Event
          </a>

          <a
            href="#search"
            aria-label="Search events"
            className="hidden size-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] md:inline-flex"
          >
            <Search className="size-4" aria-hidden="true" />
          </a>

          <a
            href="#notifications"
            aria-label="Notifications"
            className="hidden size-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] md:inline-flex"
          >
            <Bell className="size-4" aria-hidden="true" />
          </a>

          <MobileNavMenu
            clockDisplay={viewer.clockDisplay}
            viewerName={viewer.name}
          />

          <Image
            src={viewer.avatarUrl}
            alt={viewer.name}
            width={28}
            height={28}
            className="size-7 rounded-full object-cover ring-1 ring-black/[0.08]"
          />
        </div>
      </div>
    </header>
  );
}
