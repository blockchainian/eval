import Link from 'next/link';
import Image from 'next/image';
import { Bell, CalendarDays, Compass, Menu, Search, Ticket } from 'lucide-react';
import type { ViewerProfile } from '@/types/event';

function Links() {
  return (
    <nav aria-label="Main">
      <Link href="/"><Ticket />Events</Link>
      <a href="/api/calendar" download><CalendarDays />Calendars</a>
      <a href="#community"><Compass />Discover</a>
    </nav>
  );
}

export function Navigation({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header className="topbar">
      <Link href="/" aria-label="Home" className="brand">✦</Link>
      <Links />
      <div className="account">
        <span>{viewer.clockDisplay}</span>
        <b>Create Event</b>
        <Search aria-label="Search" />
        <Bell aria-label={`${viewer.unreadNotifications} unread notifications`} />
        <Image src={viewer.avatarUrl} width={24} height={24} unoptimized alt={viewer.name} />
        <details>
          <summary aria-label="Navigation menu"><Menu /></summary>
          <Links />
        </details>
      </div>
    </header>
  );
}
