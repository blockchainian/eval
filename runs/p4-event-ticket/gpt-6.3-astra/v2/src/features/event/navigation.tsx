import Link from 'next/link';
import Image from 'next/image';
import { Bell, CalendarDays, Compass, Layers, Menu, Plus } from 'lucide-react';
import type { EventDetail, ViewerProfile } from '@/types/event';
import { EventSearch } from './event-search';

export function Navigation({ viewer, event }: { viewer: ViewerProfile; event: EventDetail }) {
  const links = (
    <>
      <Link href="/" aria-current="page"><CalendarDays />Events</Link>
      <a href="#schedule"><Layers />Calendars</a>
      <a href={event.featuredIn.href}><Compass />Discover</a>
    </>
  );

  return (
    <header className="topbar">
      <Link href="/" aria-label="Home" className="brand">
        <svg width="30" height="30" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
          <path d="M15 1Q16 -1 17 1C19 11 21 13 31 15Q33 16 31 17C21 19 19 21 17 31Q16 33 15 31C13 21 11 19 1 17Q-1 16 1 15C11 13 13 11 15 1Z" />
        </svg>
      </Link>
      <nav>{links}</nav>
      <button className="menu-toggle" popoverTarget="menu" aria-label="Navigation menu"><Menu /></button>
      <nav id="menu" popover="auto">{links}</nav>
      <span className="clock">{viewer.clockDisplay}</span>
      <button disabled className="create" title="Event creation unavailable"><Plus size={16} />Create Event</button>
      <EventSearch title={event.title} city={event.venue.city} />
      <button popoverTarget="notifications" aria-label="Notifications"><Bell /></button>
      <div popover="auto" id="notifications">Notifications · {viewer.unreadNotifications}</div>
      <button popoverTarget="profile" aria-label={viewer.name}>
        <Image className="rounded-full" src={viewer.avatarUrl} alt="" width={32} height={32} />
      </button>
      <div popover="auto" id="profile">{viewer.name}<br />{viewer.email}</div>
    </header>
  );
}
