import Image from 'next/image';
import Link from 'next/link';
import { Bell, CalendarDays, Compass, Search, Ticket } from 'lucide-react';
import type { ViewerProfile } from '@/types/event';
import { MobileMenu } from './mobile-menu';

export function Navigation({ viewer }: { viewer: ViewerProfile }) {
  const links = (
    <>
      <Link href="/"><Ticket />Events</Link>
      <a href="https://luma.com/calendars"><CalendarDays />Calendars</a>
      <a href="https://luma.com/discover"><Compass />Discover</a>
    </>
  );

  return (
    <nav aria-label="Main">
      <Link className="brand" href="/" aria-label="Home">✦</Link>
      <div className="desktop-links">{links}</div>
      <div className="nav-actions">
        <span>{viewer.clockDisplay}</span>
        <a href="https://luma.com/create">Create Event</a>
        <a href="https://luma.com/search" aria-label="Search"><Search /></a>
        <a href="https://luma.com/notifications" aria-label="Notifications"><Bell /></a>
      </div>
      <Image src={viewer.avatarUrl} alt={viewer.name} width={24} height={24} className="rounded-full" />
      <MobileMenu>
        {links}
        <a href="https://luma.com/create">Create Event</a>
        <a href="https://luma.com/search">Search</a>
        <a href="https://luma.com/notifications">Notifications</a>
      </MobileMenu>
    </nav>
  );
}
