import Image from 'next/image';
import Link from 'next/link';
import { CalendarDays, Sparkle } from 'lucide-react';
import type { ViewerProfile } from '@/types/event';
import { MobileNavigation } from './mobile-navigation';
import { EventSearch, Notifications } from './navigation-dialogs';
import { createEventUrl, secondaryNavigation } from './navigation-links';

export function EventHeader({ viewer, eventTitle }: { viewer: ViewerProfile; eventTitle: string }) {
  return (
    <header className="event-header">
      <div className="event-header-inner">
        <nav className="event-header-start" aria-label="Primary navigation">
          <Link className="header-icon header-brand" href="/" aria-label="Home">
            <Sparkle size={25} fill="currentColor" strokeWidth={1} aria-hidden="true" />
          </Link>
          <Link className="header-link header-events" href="/" aria-current="page">
            <CalendarDays size={17} aria-hidden="true" />
            Events
          </Link>
          {secondaryNavigation.map(({ label, href, icon: Icon }) => (
            <a key={href} className="header-link header-secondary" href={href}>
              <Icon size={17} aria-hidden="true" />
              {label}
            </a>
          ))}
        </nav>
        <div className="event-header-end">
          <span className="header-clock">{viewer.clockDisplay}</span>
          <a className="header-link header-secondary header-create" href={createEventUrl} target="_blank" rel="noopener noreferrer">
            Create Event
          </a>
          <EventSearch eventTitle={eventTitle} />
          <Notifications unread={viewer.unreadNotifications} />
          <Image className="header-avatar" src={viewer.avatarUrl} alt={viewer.name} width={32} height={32} />
          <MobileNavigation />
        </div>
      </div>
    </header>
  );
}
