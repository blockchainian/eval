import { Bell, Calendar, Compass, Search, Ticket } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { MobileNavMenu } from '@/features/event-detail/components/mobile-nav-menu';
import type { ViewerProfile } from '@/types/event';

interface SiteHeaderProps {
  viewer: ViewerProfile;
}

const PRIMARY_LINKS = [
  { label: 'Events', href: '#events', icon: Ticket },
  { label: 'Calendars', href: '#calendars', icon: Calendar },
  { label: 'Discover', href: '#discover', icon: Compass },
] as const;

export function SiteHeader({ viewer }: SiteHeaderProps) {
  return (
    <header className="relative z-10 w-full">
      <div className="mx-auto flex h-14 max-w-[1512px] items-center justify-between px-4 md:h-[52px] md:px-5">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            aria-label="Home"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 md:min-h-8 md:min-w-8"
          >
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              className="size-[18px]"
              aria-hidden="true"
            >
              <path d="M10 1.5C10.4 6.2 13.8 9.6 18.5 10C13.8 10.4 10.4 13.8 10 18.5C9.6 13.8 6.2 10.4 1.5 10C6.2 9.6 9.6 6.2 10 1.5Z" />
            </svg>
          </Link>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-5 md:flex lg:ml-[246px]"
          >
            {PRIMARY_LINKS.map(({ label, href, icon: Icon }) => (
              <a
                key={label}
                href={href}
                className="inline-flex items-center gap-1.5 rounded-md py-1 text-[13.5px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
              >
                <Icon className="size-[15px] stroke-[1.75]" aria-hidden="true" />
                <span>{label}</span>
              </a>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2 md:gap-4">
          <span className="hidden text-[13px] font-normal text-[var(--text-secondary)] md:inline">
            {viewer.clockDisplay}
          </span>

          <a
            href="#create-event"
            className="hidden rounded-md py-1 text-[13.5px] font-medium text-[var(--text-primary)] transition-colors hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 md:inline"
          >
            Create Event
          </a>

          <div className="flex items-center gap-2 md:gap-2.5">
            <a
              href="#search"
              aria-label="Search events"
              className="hidden size-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 md:inline-flex"
            >
              <Search className="size-4 stroke-[1.8]" aria-hidden="true" />
            </a>

            <a
              href="#notifications"
              aria-label="Notifications"
              className="hidden size-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 md:inline-flex"
            >
              <Bell className="size-4 stroke-[1.8]" aria-hidden="true" />
            </a>

            <div className="relative size-7 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10">
              <Image
                src={viewer.avatarUrl}
                alt={viewer.name}
                width={28}
                height={28}
                className="size-full object-cover"
              />
            </div>

            <MobileNavMenu clockDisplay={viewer.clockDisplay} />
          </div>
        </div>
      </div>
    </header>
  );
}
