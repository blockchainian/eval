import Image from 'next/image';
import Link from 'next/link';
import { Bell, CalendarDays, Compass, Search, Sparkle, Ticket } from 'lucide-react';
import type { ViewerProfile } from '@/types/event';
import { MobileMenu } from '@/features/event/mobile-menu';

const navigation = [
  { label: 'Events', href: '#event', icon: Ticket },
  { label: 'Calendars', href: 'https://lu.ma/calendars', icon: CalendarDays },
  { label: 'Discover', href: 'https://lu.ma/discover', icon: Compass },
];

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header className="site-header">
      <Link className="site-mark" href="/" aria-label="Home"><Sparkle size={20} fill="currentColor" strokeWidth={0} /></Link>
      <nav className="desktop-nav" aria-label="Main navigation">
        {navigation.map(({ label, href, icon: Icon }) => (
          <a key={label} href={href}><Icon size={16} />{label}</a>
        ))}
      </nav>
      <div className="header-tools">
        <span>{viewer.clockDisplay}</span>
        <a className="create-event" href="https://lu.ma/create">Create Event</a>
        <a href="https://lu.ma/discover" aria-label="Search"><Search size={17} /></a>
        <a href="https://lu.ma/notifications" aria-label={`Notifications (${viewer.unreadNotifications} unread)`}><Bell size={17} /></a>
      </div>
      <a className="viewer-link" href="https://lu.ma/settings" aria-label={viewer.name}>
        <Image className="avatar" src={viewer.avatarUrl} alt="" width={24} height={24} />
      </a>
      <MobileMenu links={[...navigation.map(({ label, href }) => ({ label, href })), { label: 'Create Event', href: 'https://lu.ma/create' }]} />
    </header>
  );
}
