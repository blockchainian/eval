import Image from 'next/image';
import Link from 'next/link';
import { Bell, CalendarDays, Compass, Menu, Search, Ticket } from 'lucide-react';
import type { ViewerProfile } from '@/types/event';

function NavigationLinks() {
  return (
    <>
      <a href="https://lu.ma/home"><Ticket size={16} /> Events</a>
      <a href="https://lu.ma/calendars"><CalendarDays size={16} /> Calendars</a>
      <a href="https://lu.ma/discover"><Compass size={16} /> Discover</a>
    </>
  );
}

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header className="site-header">
      <Link href="/" aria-label="Home" className="brand">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path fill="currentColor" d="M12 1c.7 6.5 4.5 10.3 11 11-6.5.7-10.3 4.5-11 11C11.3 16.5 7.5 12.7 1 12 7.5 11.3 11.3 7.5 12 1Z" />
        </svg>
      </Link>
      <nav className="desktop-nav" aria-label="Main navigation"><NavigationLinks /></nav>
      <div className="header-tools">
        <span className="header-clock">{viewer.clockDisplay}</span>
        <a className="create-event" href="https://lu.ma/create">Create Event</a>
        <a href="https://lu.ma/discover" aria-label="Search events"><Search size={17} /></a>
        <a href="https://lu.ma/notifications" aria-label="Notifications"><Bell size={17} /></a>
        <a href="https://lu.ma/settings" aria-label={`Profile for ${viewer.name}`}>
          <Image src={viewer.avatarUrl} width={24} height={24} className="avatar" alt="" />
        </a>
      </div>
      <details className="mobile-nav">
        <summary aria-label="Navigation menu"><Menu size={22} aria-hidden="true" /></summary>
        <nav aria-label="Mobile navigation">
          <NavigationLinks />
          <a href="https://lu.ma/create">Create Event</a>
          <a href="https://lu.ma/notifications">Notifications</a>
          <a href="https://lu.ma/settings">Profile</a>
        </nav>
      </details>
    </header>
  );
}
