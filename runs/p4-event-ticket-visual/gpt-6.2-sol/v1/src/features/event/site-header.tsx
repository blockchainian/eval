import Image from 'next/image';
import Link from 'next/link';
import { Bell, CalendarDays, Compass, Search, Ticket } from 'lucide-react';
import { MobileMenu } from '@/features/event/mobile-menu';
import type { ViewerProfile } from '@/types/event';

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header className="site-header">
      <Link className="site-mark" href="/" aria-label="Home">✦</Link>
      <nav className="desktop-nav" aria-label="Main navigation">
        <Link href="/" aria-current="page"><Ticket aria-hidden />Events</Link>
        <a href="https://lu.ma/calendars"><CalendarDays aria-hidden />Calendars</a>
        <a href="https://lu.ma/discover"><Compass aria-hidden />Discover</a>
      </nav>
      <div className="header-tools">
        <span className="viewer-clock">{viewer.clockDisplay}</span>
        <a className="create-event" href="https://lu.ma/create">Create Event</a>
        <a className="header-icon" href="https://lu.ma/discover" aria-label="Search"><Search aria-hidden /></a>
        <a className="header-icon" href="https://lu.ma/notifications" aria-label={`Notifications (${viewer.unreadNotifications} unread)`}><Bell aria-hidden /></a>
        <MobileMenu unread={viewer.unreadNotifications} />
        <a className="profile-link" href="https://lu.ma/settings" aria-label={`Profile for ${viewer.name}`}>
          <Image className="avatar" src={viewer.avatarUrl} alt="" width={24} height={24} />
        </a>
      </div>
    </header>
  );
}
