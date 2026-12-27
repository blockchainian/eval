import Image from 'next/image';
import { Bell, CalendarDays, Compass, Search, Ticket } from 'lucide-react';
import { MobileNavigation } from './mobile-navigation';
import type { ViewerProfile } from '@/types/event';

export function EventNavigation({ viewer }: { viewer: ViewerProfile }) {
  const links = (
    <>
      <a className="flex min-h-11 items-center gap-2" href="#event"><Ticket size={18} />Events</a>
      <a className="flex min-h-11 items-center gap-2" href="#schedule"><CalendarDays size={17} />Calendars</a>
      <a className="flex min-h-11 items-center gap-2" href="#community"><Compass size={17} />Discover</a>
    </>
  );

  return (
    <header className="relative flex h-[52px] items-center justify-between px-4 text-sm font-medium tracking-[-0.01em] text-[#a1a3a5]">
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
        <path d="M10 0Q10 10 20 10Q10 10 10 20Q10 10 0 10Q10 10 10 0" />
      </svg>
      <nav className="absolute left-[max(60px,calc(50%-464px))] hidden gap-5 md:flex">{links}</nav>

      <div className="flex items-center gap-4">
        <span className="hidden font-normal lg:block">{viewer.clockDisplay}</span>
        <span className="hidden text-[#595e62] md:inline">Create Event</span>
        <Search className="hidden md:block" size={18} />
        <Bell className="hidden md:block" size={17} />
        <Image src={viewer.avatarUrl} alt={viewer.name} width={24} height={24} className="rounded-full" />
        <MobileNavigation>{links}</MobileNavigation>
      </div>
    </header>
  );
}
