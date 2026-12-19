import { Bell, Calendar, Compass, Search, Ticket } from 'lucide-react';
import Image from 'next/image';
import { MobileNavMenu } from '@/features/event-detail/components/mobile-nav-menu';
import type { ViewerProfile } from '@/types/event';

interface TopNavProps {
  viewer: ViewerProfile;
}

const PRIMARY_LINKS = [
  { label: 'Events', href: '#event-top', icon: Ticket },
  { label: 'Calendars', href: '#community', icon: Calendar },
  { label: 'Discover', href: '#about-event', icon: Compass },
] as const;

export function TopNav({ viewer }: TopNavProps) {
  return (
    <header className="relative z-20 w-full">
      <div className="relative flex h-14 items-center justify-between px-4 sm:px-6 lg:px-5">
        <a
          href="#event-top"
          aria-label="Luma Home"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#9ca1a9] transition-colors hover:text-[var(--text-primary)] md:min-h-8 md:min-w-8 lg:absolute lg:left-5"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M8 1C8.35 4.85 11.15 7.65 15 8C11.15 8.35 8.35 11.15 8 15C7.65 11.15 4.85 8.35 1 8C4.85 7.65 7.65 4.85 8 1Z" />
          </svg>
        </a>

        <div className="hidden md:flex md:flex-1 md:items-center md:pl-4 lg:mx-auto lg:w-full lg:max-w-[960px] lg:flex-none lg:px-6">
          <nav aria-label="Primary navigation" className="flex items-center gap-5">
            {PRIMARY_LINKS.map(({ label, href, icon: Icon }) => (
              <a
                key={label}
                href={href}
                className="inline-flex items-center gap-1.5 rounded-md py-1 text-[13.5px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                <Icon className="size-3.5 opacity-80" aria-hidden="true" />
                <span>{label}</span>
              </a>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2 md:gap-4 lg:absolute lg:right-5">
          <span className="hidden text-[13px] font-normal text-[var(--text-tertiary)] md:inline">
            {viewer.clockDisplay}
          </span>

          <a
            href="#event-top"
            className="hidden text-[13.5px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] md:inline"
          >
            Create Event
          </a>

          <div className="hidden items-center gap-2 md:flex">
            <button
              type="button"
              aria-label="Search events"
              className="inline-flex size-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-black/5 hover:text-[var(--text-primary)]"
            >
              <Search className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Notifications"
              className="inline-flex size-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-black/5 hover:text-[var(--text-primary)]"
            >
              <Bell className="size-4" aria-hidden="true" />
            </button>
          </div>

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
          />
        </div>
      </div>
    </header>
  );
}
