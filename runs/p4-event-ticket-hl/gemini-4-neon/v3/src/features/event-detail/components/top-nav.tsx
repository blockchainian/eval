import { Bell, CalendarDays, Compass, Search, Ticket } from 'lucide-react';
import Image from 'next/image';
import { MobileNavMenu } from '@/features/event-detail/components/mobile-nav-menu';
import type { ViewerProfile } from '@/types/event';

interface TopNavProps {
  viewer: ViewerProfile;
}

const PRIMARY_LINKS = [
  { label: 'Events', href: '#event-top', icon: Ticket },
  { label: 'Calendars', href: '#presented-by', icon: CalendarDays },
  { label: 'Discover', href: '#featured-singapore', icon: Compass },
] as const;

export function TopNav({ viewer }: TopNavProps) {
  return (
    <header className="w-full border-b border-transparent">
      <div className="relative mx-auto flex h-14 max-w-[1512px] items-center justify-between gap-2 px-4 sm:px-5">
        <div className="relative z-10 flex items-center gap-2">
          <a
            href="#event-top"
            aria-label="Luma home"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#5c6168] transition-colors hover:text-[#131517] md:size-8 md:min-h-0 md:min-w-0"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M8 0.5C8.35 4.2 11.8 7.65 15.5 8C11.8 8.35 8.35 11.8 8 15.5C7.65 11.8 4.2 8.35 0.5 8C4.2 7.65 7.65 4.2 8 0.5Z" />
            </svg>
          </a>
        </div>

        <nav
          aria-label="Primary"
          className="pointer-events-none hidden md:absolute md:inset-x-0 md:flex md:justify-center"
        >
          <div className="flex w-full max-w-[940px] items-center px-4 sm:px-6">
            <ul className="pointer-events-auto flex items-center gap-5">
              {PRIMARY_LINKS.map(({ label, href, icon: Icon }) => (
                <li key={label}>
                  <a
                    href={href}
                    className="inline-flex items-center gap-1.5 rounded-md px-1 py-1 text-[13.5px] font-medium text-[#5c6168] transition-colors hover:text-[#131517]"
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                    <span>{label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <div className="relative z-10 flex items-center gap-2 md:gap-3.5">
          <span className="hidden text-[13px] font-normal whitespace-nowrap text-[#5c6168] lg:inline">
            {viewer.clockDisplay}
          </span>

          <a
            href="#create-event"
            className="hidden rounded-md px-1.5 py-1 text-[13.5px] font-medium whitespace-nowrap text-[#131517] transition-colors hover:text-[#5c6168] md:inline-flex"
          >
            Create Event
          </a>

          <button
            type="button"
            aria-label="Search events"
            className="hidden size-8 items-center justify-center rounded-full text-[#5c6168] transition-colors hover:bg-black/[0.05] hover:text-[#131517] md:inline-flex"
          >
            <Search className="size-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label="Notifications"
            className="hidden size-8 items-center justify-center rounded-full text-[#5c6168] transition-colors hover:bg-black/[0.05] hover:text-[#131517] md:inline-flex"
          >
            <Bell className="size-4" aria-hidden="true" />
          </button>

          <MobileNavMenu clockDisplay={viewer.clockDisplay} />

          <div className="inline-flex min-h-11 min-w-11 items-center justify-center md:min-h-0 md:min-w-0">
            <Image
              src={viewer.avatarUrl}
              alt={viewer.name}
              width={28}
              height={28}
              className="size-7 rounded-full object-cover ring-1 ring-black/10"
            />
          </div>
        </div>
      </div>
    </header>
  );
}
