import { ArrowUpRight, Bell, CalendarDays, Compass, Layers, Menu, Search } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ViewerProfile } from '@/types/event';
import styles from './navigation.module.css';

const destinations = [
  { label: 'Calendars', href: 'https://luma.com/calendars', Icon: Layers },
  { label: 'Discover', href: 'https://luma.com/discover', Icon: Compass },
];

export function Navigation({ viewer }: { viewer: ViewerProfile }) {
  const links = destinations.map(({ label, href, Icon }) => (
    <a key={label} href={href} className={styles.link}>
      <Icon size={16} aria-hidden="true" />
      {label}
    </a>
  ));

  return (
    <header className={styles.header}>
      <nav className={styles.nav} aria-label="Primary navigation">
        <Link href="/" aria-label="Home" className={styles.brand}>
          <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
            <path fill="currentColor" d="M16 0c2.3 10.4 5.6 13.7 16 16-10.4 2.3-13.7 5.6-16 16C13.7 21.6 10.4 18.3 0 16 10.4 13.7 13.7 10.4 16 0Z" />
          </svg>
        </Link>
        <Link href="/" aria-current="page" className={styles.active}>
          <CalendarDays size={16} aria-hidden="true" />Events
        </Link>
        <div className={styles.secondary}>{links}</div>
        <div className={styles.right}>
          <span className={styles.clock}>{viewer.clockDisplay}</span>
          <a href="https://luma.com/create" className={styles.create}>Create Event <ArrowUpRight size={14} aria-hidden="true" /></a>
          <button type="button" aria-label="Search" popoverTarget="nav-search" className={styles.icon}><Search size={18} /></button>
          <button type="button" aria-label="Notifications" popoverTarget="nav-notifications" className={styles.icon}><Bell size={18} /></button>
          <button type="button" aria-label="Open navigation menu" popoverTarget="nav-menu" className={styles.menu}><Menu size={20} /></button>
          <Image className={styles.avatar} src={viewer.avatarUrl} alt={viewer.name} width={32} height={32} />
        </div>
      </nav>
      <div className={styles.panel} id="nav-menu" popover="auto">
        {links}
        <a href="https://luma.com/create" className={styles.link}><ArrowUpRight size={16} />Create Event</a>
        <span className={styles.menuClock}>{viewer.clockDisplay}</span>
      </div>
      <div className={styles.panel} id="nav-notifications" popover="auto">
        <strong>Notifications</strong>
        <p>{viewer.unreadNotifications === 0 ? 'No unread notifications.' : `${viewer.unreadNotifications} unread notifications.`}</p>
      </div>
      <div className={styles.panel} id="nav-search" popover="auto">
        <form className={styles.search} role="search" action="https://luma.com/discover">
          <label htmlFor="event-search">Search events</label>
          <div><input id="event-search" name="q" type="search" placeholder="Search events" required />
          <button type="submit" aria-label="Submit search"><Search size={18} /></button></div>
        </form>
      </div>
    </header>
  );
}
