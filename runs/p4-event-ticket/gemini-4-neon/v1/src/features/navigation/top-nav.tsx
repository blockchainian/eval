import Image from 'next/image';
import { Bell, Calendar, Compass, Search, Ticket } from 'lucide-react';
import { MobileNavMenu } from '@/features/navigation/mobile-nav-menu';
import type { ViewerProfile } from '@/types/event';

interface TopNavProps {
  viewer: ViewerProfile;
}

const DESKTOP_NAV_LINKS = [
  { href: '#events', label: 'Events', Icon: Ticket },
  { href: '#calendars', label: 'Calendars', Icon: Calendar },
  { href: '#discover', label: 'Discover', Icon: Compass },
] as const;

export function TopNav({ viewer }: TopNavProps) {
  return (
    <header className="flex h-14 w-full items-center justify-between px-4 md:h-[52px] md:px-5">
      <div className="flex items-center gap-6">
        <a
          href="#top"
          aria-label="Home"
          className="-ml-2.5 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md text-[#9aa0a6] transition-colors hover:text-[#5c6168] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:ml-0 md:size-6 md:min-h-0 md:min-w-0"
        >
          <svg
            viewBox="0 0 16 16"
            className="size-4"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M8 0.5C8.35 4.85 11.15 7.65 15.5 8C11.15 8.35 8.35 11.15 8 15.5C7.65 11.15 4.85 8.35 0.5 8C4.85 7.65 7.65 4.85 8 0.5Z" />
          </svg>
        </a>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-5 md:flex lg:ml-[max(0px,calc(50vw-532px))]"
        >
          {DESKTOP_NAV_LINKS.map(({ href, label, Icon }) => (
            <a
              key={href}
              href={href}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap text-[#5c6168] transition-colors hover:text-[#131517] focus-visible:rounded focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none"
            >
              <Icon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </a>
          ))}
        </nav>
      </div>

      <div className="hidden items-center gap-3.5 md:flex">
        <span className="text-[13px] whitespace-nowrap text-[#5c6168] tabular-nums">
          {viewer.clockDisplay}
        </span>

        <a
          href="#create-event"
          className="text-[13px] font-medium whitespace-nowrap text-[#5c6168] transition-colors hover:text-[#131517] focus-visible:rounded focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none"
        >
          Create Event
        </a>

        <button
          type="button"
          aria-label="Search events"
          className="inline-flex size-7 items-center justify-center rounded-md text-[#5c6168] transition-colors hover:bg-neutral-200/60 hover:text-[#131517] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none"
        >
          <Search className="size-[15px]" aria-hidden="true" />
        </button>

        <button
          type="button"
          aria-label="Notifications"
          className="inline-flex size-7 items-center justify-center rounded-md text-[#5c6168] transition-colors hover:bg-neutral-200/60 hover:text-[#131517] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none"
        >
          <Bell className="size-[15px]" aria-hidden="true" />
        </button>

        <Image
          src={viewer.avatarUrl}
          alt={viewer.name}
          width={24}
          height={24}
          className="size-6 shrink-0 rounded-full object-cover"
        />
      </div>

      <div className="flex items-center gap-2 md:hidden">
        <Image
          src={viewer.avatarUrl}
          alt={viewer.name}
          width={28}
          height={28}
          className="size-7 shrink-0 rounded-full object-cover"
        />

        <MobileNavMenu viewer={viewer} />
      </div>
    </header>
  );
}
