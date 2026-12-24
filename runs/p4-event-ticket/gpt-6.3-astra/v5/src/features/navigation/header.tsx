import { Bell, CalendarDays, Compass, Search, Ticket } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ViewerProfile } from '@/types/event';
import { MobileMenu } from './mobile-menu';

const navigationLink = 'flex min-h-11 items-center gap-1.5 rounded-lg px-2 hover:bg-black/5 active:bg-black/10 motion-safe:transition-colors md:min-h-9';
const iconButton = 'grid size-11 place-items-center rounded-full hover:bg-black/5 active:bg-black/10 motion-safe:transition-colors md:size-9';

export function Header({ viewer }: { viewer: ViewerProfile }) {
  const secondaryLinks = (
    <>
      <a href="#calendars" className={navigationLink}>
        <CalendarDays size={16} aria-hidden /> Calendars
      </a>

      <a href="#discover" className={navigationLink}>
        <Compass size={16} aria-hidden /> Discover
      </a>
    </>
  );

  return (
    <header className="flex h-16 items-center justify-between gap-2 px-3 text-sm font-medium text-(--text-secondary) md:px-5 lg:px-8">
      <nav aria-label="Main" className="flex items-center gap-2 md:gap-1">
        <Link href="/" aria-label="Home" className={`${iconButton} text-(--text-primary) md:mr-3`}>
          <svg viewBox="0 0 32 32" width="28" height="28" fill="currentColor" aria-hidden>
            <path d="M16 0C18 11 21 14 32 16C21 18 18 21 16 32C14 21 11 18 0 16C11 14 14 11 16 0Z" />
          </svg>
        </Link>

        <Link href="/" aria-current="page" className={`${navigationLink} font-semibold text-(--text-primary)`}>
          <Ticket size={16} aria-hidden className="hidden -rotate-12 sm:block" /> Events
        </Link>

        <div className="hidden items-center gap-1 md:flex">{secondaryLinks}</div>

        <MobileMenu>
          {secondaryLinks}
          <a href="#create-event" className={navigationLink}>Create Event</a>
          <span className="px-2 py-1 text-xs tabular-nums">{viewer.clockDisplay}</span>
        </MobileMenu>
      </nav>

      <div className="flex items-center gap-2 md:gap-1">
        <span className="mr-2 hidden text-[13px] tabular-nums md:block">{viewer.clockDisplay}</span>
        <a href="#create-event" className={`${navigationLink} max-md:hidden`}>Create Event</a>

        <button type="button" aria-label="Search" className={iconButton}>
          <Search size={19} aria-hidden />
        </button>
        <button type="button" aria-label="Notifications" className={iconButton}>
          <Bell size={19} aria-hidden />
        </button>

        <Image
          src={viewer.avatarUrl}
          width={32}
          height={32}
          alt={viewer.name}
          className="size-8 rounded-full object-cover md:ml-2"
        />
      </div>
    </header>
  );
}
