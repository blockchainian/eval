import { CalendarDays, CalendarRange, Compass } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ViewerProfile } from '@/types/event';
import { CreateEvent, MobileNavigation, Notifications, SearchEvents } from './header-controls';

export function EventHeader({ viewer, eventTitle }: { viewer: ViewerProfile; eventTitle: string }) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <div className="header-left">
          <Link href="/" className="brand-mark" aria-label="Home">
            <svg width="26" height="26" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
              <path d="M16 0C18.1 10.4 21.6 13.9 32 16 21.6 18.1 18.1 21.6 16 32 13.9 21.6 10.4 18.1 0 16 10.4 13.9 13.9 10.4 16 0Z" />
            </svg>
          </Link>
          <nav className="desktop-navigation" aria-label="Main navigation">
            <a href="#event" aria-current="page"><CalendarDays size={16} /> Events</a>
            <a href="#calendar"><CalendarRange size={16} /> Calendars</a>
            <a href="#about"><Compass size={16} /> Discover</a>
          </nav>
        </div>
        <div className="header-right">
          <span className="viewer-time">{viewer.clockDisplay}</span>
          <CreateEvent />
          <SearchEvents eventTitle={eventTitle} />
          <Notifications count={viewer.unreadNotifications} />
          <Image className="avatar viewer-avatar" src={viewer.avatarUrl} alt={viewer.name} width={34} height={34} />
          <MobileNavigation clockDisplay={viewer.clockDisplay} />
        </div>
      </div>
    </header>
  );
}
