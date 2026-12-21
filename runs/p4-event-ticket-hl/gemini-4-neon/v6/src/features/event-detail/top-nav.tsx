import { Bell, CalendarDays, Compass, Search, Ticket } from 'lucide-react';
import Image from 'next/image';
import { MobileNavMenu } from '@/features/event-detail/mobile-nav-menu';
import type { ViewerProfile } from '@/types/event';

interface TopNavProps {
  viewer: ViewerProfile;
}

export function TopNav({ viewer }: TopNavProps) {
  return (
    <header className="relative z-10 h-[52px] w-full">
      <div className="relative flex h-full w-full items-center justify-between px-4">
        <a
          href="#top"
          aria-label="Luma home"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#9ca1a8] transition-colors hover:text-[#131517] md:min-h-0 md:min-w-0 md:size-8"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12 1.5C12.7 7.6 16.4 11.3 22.5 12C16.4 12.7 12.7 16.4 12 22.5C11.3 16.4 7.6 12.7 1.5 12C7.6 11.3 11.3 7.6 12 1.5Z" />
          </svg>
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex md:items-center md:gap-5 lg:pointer-events-auto lg:absolute lg:left-1/2 lg:w-full lg:max-w-[930px] lg:-translate-x-1/2"
        >
          <a
            href="#events"
            className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[#686d75] transition-colors hover:text-[#131517]"
          >
            <Ticket className="size-[15px] stroke-[1.8]" aria-hidden="true" />
            <span>Events</span>
          </a>

          <a
            href="#calendars"
            className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[#686d75] transition-colors hover:text-[#131517]"
          >
            <CalendarDays className="size-[15px] stroke-[1.8]" aria-hidden="true" />
            <span>Calendars</span>
          </a>

          <a
            href="#discover"
            className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[#686d75] transition-colors hover:text-[#131517]"
          >
            <Compass className="size-[15px] stroke-[1.8]" aria-hidden="true" />
            <span>Discover</span>
          </a>
        </nav>

        <div className="flex items-center gap-2 md:gap-2.5">
          <span className="hidden text-[13.5px] font-normal text-[#686d75] lg:inline">
            {viewer.clockDisplay}
          </span>

          <a
            href="#create-event"
            className="hidden text-[13.5px] font-medium text-[#4b5057] transition-colors hover:text-[#131517] md:inline"
          >
            Create Event
          </a>

          <a
            href="#search"
            aria-label="Search events"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#686d75] transition-colors hover:text-[#131517] md:min-h-0 md:min-w-0 md:size-7"
          >
            <Search className="size-[16px] stroke-[1.9]" aria-hidden="true" />
          </a>

          <a
            href="#notifications"
            aria-label="Notifications"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#686d75] transition-colors hover:text-[#131517] md:min-h-0 md:min-w-0 md:size-7"
          >
            <Bell className="size-[16px] stroke-[1.9]" aria-hidden="true" />
          </a>

          <div className="relative size-6 shrink-0 overflow-hidden rounded-full">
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
      </div>
    </header>
  );
}
