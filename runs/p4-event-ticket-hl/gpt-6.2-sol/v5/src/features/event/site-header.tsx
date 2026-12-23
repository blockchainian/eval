import { Bell, CalendarDays, Compass, Search, Ticket } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { MobileNavigation } from '@/features/event/mobile-navigation';
import type { ViewerProfile } from '@/types/event';

export function SiteHeader({ viewer }: { viewer: Pick<ViewerProfile, 'avatarUrl' | 'name' | 'clockDisplay' | 'unreadNotifications'> }) {
  const navigation = (
    <>
      <a href="#event-title" className="flex min-h-11 items-center gap-2"><Ticket size={16} aria-hidden />Events</a>
      <a href="/api/calendar" className="flex min-h-11 items-center gap-2"><CalendarDays size={16} aria-hidden />Calendars</a>
      <a href="#community" className="flex min-h-11 items-center gap-2"><Compass size={16} aria-hidden />Discover</a>
    </>
  );

  return (
    <header className="relative mx-auto flex min-h-[52px] items-center justify-between gap-4 px-4 text-sm font-medium text-[var(--text-secondary)]">
      <Link href="/" aria-label="Event home" className="grid size-11 shrink-0 place-items-center text-[24px] md:size-5">✦</Link>
      <nav aria-label="Primary navigation" className="absolute left-[max(3rem,calc((100%_-_928px)/2))] hidden items-center gap-5 md:flex">
        {navigation}
      </nav>

      <div className="ml-auto flex items-center gap-4">
        <p className="hidden xl:block">{viewer.clockDisplay}</p>
        <a href="https://lu.ma/create" className="hidden whitespace-nowrap lg:block">Create Event</a>
        <a href="https://lu.ma/discover" aria-label="Search events" className="hidden lg:block"><Search size={17} aria-hidden /></a>
        <span className="hidden lg:block" aria-label={`${viewer.unreadNotifications} unread notifications`} role="img"><Bell size={17} aria-hidden /></span>
        <Image src={viewer.avatarUrl} width={24} height={24} alt={viewer.name} className="rounded-full" />
        <MobileNavigation>{navigation}</MobileNavigation>
      </div>
    </header>
  );
}
