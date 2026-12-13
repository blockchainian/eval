import Image from 'next/image';
import Link from 'next/link';
import { CalendarDays, Compass, Ticket } from 'lucide-react';
import { TopNavbarActions } from '@/components/layout/top-navbar-actions';
import type { ViewerProfile } from '@/types/event';

interface TopNavbarProps {
  viewer: ViewerProfile;
  eventTitle: string;
}

export function TopNavbar({ viewer, eventTitle }: TopNavbarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 border-b border-[rgba(19,21,23,0.06)] bg-[#f3f5f7]/88 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-5">
          <Link
            href="/"
            aria-label="Home"
            className="inline-flex size-11 items-center justify-center rounded-lg text-[#5c6168] transition-colors hover:bg-[rgba(19,21,23,0.05)] hover:text-[#131517] focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:outline-none md:size-9"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 2C12.5 7.5 16.5 11.5 22 12C16.5 12.5 12.5 16.5 12 22C11.5 16.5 7.5 12.5 2 12C7.5 11.5 11.5 7.5 12 2Z" />
            </svg>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            <Link
              href="/"
              aria-current="page"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-[#131517] transition-colors hover:bg-[rgba(19,21,23,0.05)]"
            >
              <Ticket className="size-3.5 text-[#131517]" strokeWidth={1.9} />
              <span>Events</span>
            </Link>
            <a
              href="#presented-by"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-[#5c6168] transition-colors hover:bg-[rgba(19,21,23,0.05)] hover:text-[#131517]"
            >
              <CalendarDays className="size-3.5" strokeWidth={1.85} />
              <span>Calendars</span>
            </a>
            <a
              href="#about-event"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-[#5c6168] transition-colors hover:bg-[rgba(19,21,23,0.05)] hover:text-[#131517]"
            >
              <Compass className="size-3.5" strokeWidth={1.85} />
              <span>Discover</span>
            </a>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2 md:gap-3">
          <span className="hidden text-[13px] font-normal text-[#878c94] tabular-nums lg:inline">
            {viewer.clockDisplay}
          </span>

          <TopNavbarActions
            viewer={{
              name: viewer.name,
              email: viewer.email,
              clockDisplay: viewer.clockDisplay,
              unreadNotifications: viewer.unreadNotifications,
            }}
            eventTitle={eventTitle}
          />

          <div className="relative size-8 shrink-0 overflow-hidden rounded-full ring-1 ring-[rgba(19,21,23,0.1)] md:size-7">
            <Image
              src={viewer.avatarUrl}
              alt={viewer.name}
              width={32}
              height={32}
              className="size-full object-cover"
            />
          </div>
        </div>
      </div>
    </header>
  );
}
