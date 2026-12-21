import { Bell, CalendarDays, Compass, Search, Ticket } from 'lucide-react';
import Image from 'next/image';
import { MobileNavMenu } from '@/features/event-detail/mobile-nav-menu';
import type { ViewerProfile } from '@/types/event';

interface TopNavProps {
  viewer: ViewerProfile;
}

export function TopNav({ viewer }: TopNavProps) {
  return (
    <header className="relative flex h-[52px] w-full items-center justify-between px-4">
      <div className="flex items-center gap-5">
        <a
          href="#top"
          aria-label="Luma home"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#91959b] transition-colors hover:text-[#131517] md:min-h-0 md:min-w-0 md:size-[21px]"
        >
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            className="size-[21px]"
            aria-hidden="true"
          >
            <path d="M10 1.25C10.4 6.2 13.8 9.6 18.75 10C13.8 10.4 10.4 13.8 10 18.75C9.6 13.8 6.2 10.4 1.25 10C6.2 9.6 9.6 6.2 10 1.25Z" />
          </svg>
        </a>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-[22px] md:flex lg:pointer-events-none lg:absolute lg:inset-x-0"
        >
          <div className="flex items-center gap-[22px] lg:mx-auto lg:w-full lg:max-w-[928px]">
            <a
              href="#events"
              className="pointer-events-auto inline-flex items-center gap-1.5 text-[14px] font-medium text-[#848990] transition-colors hover:text-[#131517]"
            >
              <Ticket className="size-[15px] stroke-[1.75]" aria-hidden="true" />
              <span>Events</span>
            </a>
            <a
              href="#calendars"
              className="pointer-events-auto inline-flex items-center gap-1.5 text-[14px] font-medium text-[#848990] transition-colors hover:text-[#131517]"
            >
              <CalendarDays className="size-[15px] stroke-[1.75]" aria-hidden="true" />
              <span>Calendars</span>
            </a>
            <a
              href="#discover"
              className="pointer-events-auto inline-flex items-center gap-1.5 text-[14px] font-medium text-[#848990] transition-colors hover:text-[#131517]"
            >
              <Compass className="size-[15px] stroke-[1.75]" aria-hidden="true" />
              <span>Discover</span>
            </a>
          </div>
        </nav>
      </div>

      <div className="flex items-center gap-2 md:gap-[15px]">
        <span className="hidden text-[13.5px] font-medium text-[#848990] md:inline">
          {viewer.clockDisplay}
        </span>
        <a
          href="#create-event"
          className="hidden text-[13.5px] font-medium text-[#52565c] transition-colors hover:text-[#131517] md:inline"
        >
          Create Event
        </a>
        <button
          type="button"
          aria-label="Search events"
          className="hidden size-5 items-center justify-center rounded-md text-[#848990] transition-colors hover:text-[#131517] md:inline-flex"
        >
          <Search className="size-[17px] stroke-[1.85]" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Notifications"
          className="hidden size-5 items-center justify-center rounded-md text-[#848990] transition-colors hover:text-[#131517] md:inline-flex"
        >
          <Bell className="size-[17px] stroke-[1.85]" aria-hidden="true" />
        </button>

        <div className="relative size-6 overflow-hidden rounded-full">
          <Image
            src={viewer.avatarUrl}
            alt={viewer.name}
            width={24}
            height={24}
            className="size-full object-cover"
          />
        </div>

        <MobileNavMenu clockDisplay={viewer.clockDisplay} />
      </div>
    </header>
  );
}
