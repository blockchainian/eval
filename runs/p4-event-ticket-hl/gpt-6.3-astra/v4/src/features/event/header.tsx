import Image from 'next/image';
import Link from 'next/link';
import { Bell, CalendarDays, Compass, Search, Ticket } from 'lucide-react';
import type { ViewerProfile } from '@/types/event';
import { MobileMenu } from './mobile-menu';

export function Header({ viewer }: { viewer: ViewerProfile }) {
  const links = (
    <>
      <Link href="/">
        <Ticket /> Events
      </Link>
      <a href="https://luma.com/calendars">
        <CalendarDays /> Calendars
      </a>
      <a href="https://luma.com/discover">
        <Compass /> Discover
      </a>
    </>
  );

  return (
    <header className="flex h-[52px] items-center px-4 text-sm text-[var(--text-secondary)]">
      <span aria-hidden className="text-[27px] text-black/35">
        ✦
      </span>
      <nav className="absolute hidden md:flex gap-5 left-[max(4rem,50%-464px)]">{links}</nav>
      <div className="ml-auto flex items-center gap-4">
        <span className="hidden lg:block">{viewer.clockDisplay}</span>
        <a href="https://luma.com/create">Create Event</a>
        <a href="https://luma.com/discover" aria-label="Search">
          <Search />
        </a>
        <a
          href="https://luma.com/notifications"
          aria-label={`${viewer.unreadNotifications} notifications`}
        >
          <Bell />
        </a>
        <Image
          unoptimized
          className="rounded-full"
          src={viewer.avatarUrl}
          alt={viewer.name}
          width={24}
          height={24}
        />
        <MobileMenu>
          {links}
          <a href="https://luma.com/create">Create Event</a>
        </MobileMenu>
      </div>
    </header>
  );
}
