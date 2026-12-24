import Image from 'next/image';
import Link from 'next/link';
import { Bell, CalendarDays, Compass, Search, Ticket } from 'lucide-react';
import type { ViewerProfile } from '@/types/event';
import { MobileMenu } from './mobile-menu';

function NavigationLinks() {
  return (
    <>
      <Link className="flex min-h-11 items-center gap-2" href="/"><Ticket size={16} /> Events</Link>
      <a className="flex min-h-11 items-center gap-2" href="https://luma.com/calendars"><CalendarDays size={16} /> Calendars</a>
      <a className="flex min-h-11 items-center gap-2" href="https://luma.com/discover"><Compass size={16} /> Discover</a>
    </>
  );
}

export function Navigation({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header className="relative flex h-[52px] items-center justify-between px-4 text-sm text-[#65696e]">
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden fill="#a1a4a6">
        <path d="M10 0Q11 9 20 10Q11 11 10 20Q9 11 0 10Q9 9 10 0" />
      </svg>
      <nav className="absolute left-[max(64px,50%-464px)] hidden gap-5 font-medium md:flex">
        <NavigationLinks />
      </nav>
      <div className="flex items-center gap-4">
        <span className="hidden lg:block">{viewer.clockDisplay}</span>
        <a href="https://luma.com/create" className="hidden font-medium md:block">Create Event</a>
        <Search size={16} className="hidden md:block" />
        <Bell size={16} className="hidden md:block" aria-label={`${viewer.unreadNotifications} notifications`} />
        <Image unoptimized src={viewer.avatarUrl} width={24} height={24} alt={viewer.name} className="rounded-full" />
        <MobileMenu>
          <NavigationLinks />
          <a href="https://luma.com/create" className="flex min-h-11 items-center">Create Event</a>
        </MobileMenu>
      </div>
    </header>
  );
}
