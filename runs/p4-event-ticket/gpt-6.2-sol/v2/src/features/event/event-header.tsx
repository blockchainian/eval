import Image from 'next/image';
import Link from 'next/link';
import { CalendarDays, Compass, PanelsTopLeft, Sparkle } from 'lucide-react';
import type { ViewerProfile } from '@/types/event';
import { HeaderTools, MobileNavigation } from './header-tools';

const navigation = [
  { label: 'Events', href: '/', icon: CalendarDays },
  { label: 'Calendars', href: '#schedule', icon: PanelsTopLeft },
  { label: 'Discover', href: '#about', icon: Compass },
];

export function EventHeader({ viewer, eventTitle }: { viewer: ViewerProfile; eventTitle: string }) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link className="brand-mark" href="/" aria-label="Home"><Sparkle size={26} fill="currentColor" aria-hidden="true" /></Link>
        <nav className="primary-nav" aria-label="Primary">
          {navigation.map(({ label, href, icon: Icon }) => (
            <a href={href} key={label} aria-current={href === '/' ? 'page' : undefined}>
              <Icon size={17} aria-hidden="true" />{label}
            </a>
          ))}
        </nav>
        <div className="header-right">
          <span className="viewer-clock">{viewer.clockDisplay}</span>
          <a className="create-event" href="https://luma.com/create">Create Event</a>
          <HeaderTools title={eventTitle} unread={viewer.unreadNotifications} />
          <MobileNavigation>
            {navigation.map(({ label, href, icon: Icon }) => (
              <a href={href} key={label} aria-current={href === '/' ? 'page' : undefined}>
                <Icon size={17} aria-hidden="true" />{label}
              </a>
            ))}
            <a href="https://luma.com/create">Create Event</a>
          </MobileNavigation>
          <Image src={viewer.avatarUrl} alt={viewer.name} width={32} height={32} className="avatar" />
        </div>
      </div>
    </header>
  );
}
