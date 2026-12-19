import Image from 'next/image';
import Link from 'next/link';
import { Calendar, Compass, Ticket } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';
import { CreateEvent, EventSearch, Notifications } from './header-controls';
import { HeaderMenu } from './header-menu';
import styles from './header.module.css';

interface EventHeaderProps {
  viewer: ViewerProfile;
  eventTitle: string;
  featuredHref: string;
}

export function EventHeader({ viewer, eventTitle, featuredHref }: EventHeaderProps) {
  const links = [
    { label: 'Events', href: '#event-details', icon: Ticket },
    { label: 'Calendars', href: '#event-schedule', icon: Calendar },
    { label: 'Discover', href: featuredHref, icon: Compass },
  ];

  function renderLink({ label, href, icon: Icon }: (typeof links)[number]) {
    const current = label === 'Events';
    return (
      <a
        key={label}
        href={href}
        aria-current={current ? 'page' : undefined}
        className={cn(buttonVariants({ variant: 'ghost' }), styles.navLink, current && styles.current)}
      >
        <Icon size={16} aria-hidden="true" />
        {label}
      </a>
    );
  }

  return (
    <header className={styles.header}>
      <div className={styles.start}>
        <Link href="/" aria-label="Home" className={styles.brand}>
          <svg width="27" height="27" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" d="M12 0c.6 7.5 4.5 11.4 12 12-7.5.6-11.4 4.5-12 12C11.4 16.5 7.5 12.6 0 12 7.5 11.4 11.4 7.5 12 0Z" />
          </svg>
        </Link>
        <nav className={styles.desktopNav} aria-label="Main navigation">
          {links.map(renderLink)}
        </nav>
      </div>

      <div className={styles.end}>
        <span className={styles.clock}>{viewer.clockDisplay}</span>
        <div className={styles.desktopCreate}><CreateEvent /></div>
        <EventSearch eventTitle={eventTitle} />
        <Notifications count={viewer.unreadNotifications} />
        <Image className={styles.avatar} src={viewer.avatarUrl} width={32} height={32} alt={viewer.name} />
        <HeaderMenu>
          {links.map(renderLink)}
          <CreateEvent />
        </HeaderMenu>
      </div>
    </header>
  );
}
