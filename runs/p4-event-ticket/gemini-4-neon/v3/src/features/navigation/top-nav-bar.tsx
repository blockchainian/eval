import { Bell, Calendar, Compass, Search, Ticket } from 'lucide-react';
import Image from 'next/image';
import { MobileNavMenu } from '@/features/navigation/mobile-nav-menu';
import type { ViewerProfile } from '@/types/event';

interface TopNavBarProps {
  viewer: ViewerProfile;
}

const DESKTOP_NAV_LINKS = [
  { id: 'events', label: 'Events', href: '#event-details', icon: Ticket },
  { id: 'calendars', label: 'Calendars', href: '#event-details', icon: Calendar },
  { id: 'discover', label: 'Discover', href: '#event-details', icon: Compass },
] as const;

export function TopNavBar({ viewer }: TopNavBarProps) {
  return (
    <header className="relative w-full bg-[#f3f5f7]">
      {/* Mobile navigation bar */}
      <div className="flex h-14 items-center justify-between px-4 md:hidden">
        <a
          href="#event-details"
          aria-label="Home"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#a0a5ad] transition-colors hover:text-[#52575e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
        >
          <BrandSparkleMark />
        </a>

        <div className="flex items-center gap-2">
          <Image
            src={viewer.avatarUrl}
            alt={viewer.name}
            width={24}
            height={24}
            className="size-6 rounded-full object-cover ring-1 ring-black/10"
          />
          <MobileNavMenu viewer={viewer} />
        </div>
      </div>

      {/* Desktop and tablet navigation bar */}
      <div className="hidden h-[52px] items-center justify-between px-4 md:flex lg:px-0">
        <div className="flex items-center gap-5 lg:w-full">
          <a
            href="#event-details"
            aria-label="Home"
            className="inline-flex size-8 items-center justify-center rounded-lg text-[#a0a5ad] transition-colors hover:text-[#52575e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 lg:absolute lg:top-1/2 lg:left-4 lg:-translate-y-1/2"
          >
            <BrandSparkleMark />
          </a>

          <div className="lg:mx-auto lg:w-full lg:max-w-[930px] lg:px-6">
            <nav aria-label="Primary navigation" className="flex items-center gap-5">
              {DESKTOP_NAV_LINKS.map((navLink) => {
                const NavIcon = navLink.icon;

                return (
                  <a
                    key={navLink.id}
                    href={navLink.href}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#737880] transition-colors hover:text-[#131517] focus-visible:rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
                  >
                    <NavIcon
                      className="size-[15px] shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{navLink.label}</span>
                  </a>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3.5 lg:absolute lg:top-1/2 lg:right-4 lg:-translate-y-1/2">
          <span className="text-[13px] font-normal whitespace-nowrap text-[#737880]">
            {viewer.clockDisplay}
          </span>

          <a
            href="#event-details"
            className="text-[13px] font-medium whitespace-nowrap text-[#52575e] transition-colors hover:text-[#131517] focus-visible:rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
          >
            Create Event
          </a>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Search events"
              className="inline-flex size-7 items-center justify-center rounded-full text-[#737880] transition-colors hover:bg-black/5 hover:text-[#131517] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
            >
              <Search className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-label="Notifications"
              className="inline-flex size-7 items-center justify-center rounded-full text-[#737880] transition-colors hover:bg-black/5 hover:text-[#131517] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
            >
              <Bell className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <Image
            src={viewer.avatarUrl}
            alt={viewer.name}
            width={24}
            height={24}
            className="size-6 rounded-full object-cover ring-1 ring-black/10"
          />
        </div>
      </div>
    </header>
  );
}

function BrandSparkleMark() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M8 0.75C8.55 4.85 11.15 7.45 15.25 8C11.15 8.55 8.55 11.15 8 15.25C7.45 11.15 4.85 8.55 0.75 8C4.85 7.45 7.45 4.85 8 0.75Z" />
    </svg>
  );
}
