import Image from 'next/image';
import Link from 'next/link';
import { Bell, CalendarDays, Compass, Menu, Search, Ticket } from 'lucide-react';
import type { ViewerProfile } from '@/types/event';

function Links() {
  return (
    <nav aria-label="Events">
      <a href="https://luma.com/home"><Ticket size={16} />Events</a>
      <a href="https://luma.com/calendars"><CalendarDays size={16} />Calendars</a>
      <a href="https://luma.com/discover"><Compass size={16} />Discover</a>
    </nav>
  );
}

export function Navigation({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header>
      <Link href="/" aria-label="Home" className="brand">✦</Link>
      <Links />
      <div className="account">
        <span>{viewer.clockDisplay}</span>
        <a href="https://luma.com/create">Create Event</a>
        <a href="https://luma.com/discover" aria-label="Search"><Search size={17} /></a>
        <a href="https://luma.com/notifications" aria-label={`Notifications, ${viewer.unreadNotifications} unread`}><Bell size={17} /></a>
        <Image src={viewer.avatarUrl} alt={viewer.name} width={24} height={24} unoptimized />
        <details>
          <summary aria-label="Menu"><Menu size={20} /></summary>
          <Links />
        </details>
      </div>
    </header>
  );
}
