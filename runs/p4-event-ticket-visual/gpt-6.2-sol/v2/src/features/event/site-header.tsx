import Image from 'next/image';
import { CalendarDays, Compass, Menu, Ticket } from 'lucide-react';
import type { ViewerProfile } from '@/types/event';

function NavigationLinks() {
  return (
    <>
      <a href="#event"><Ticket /> Events</a>
      <a href="#schedule"><CalendarDays /> Calendars</a>
      <a href="#about"><Compass /> Discover</a>
    </>
  );
}

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header className="site-header">
      <a className="site-mark" href="#event" aria-label="Event home"><Ticket size={21} /></a>
      <nav className="desktop-nav page-width" aria-label="Main navigation"><NavigationLinks /></nav>
      <div className="site-account">
        <span>{viewer.clockDisplay}</span>
        <Image className="avatar" src={viewer.avatarUrl} width={24} height={24} alt={viewer.name} />
      </div>
      <details className="mobile-nav">
        <summary aria-label="Menu"><Menu size={20} /> Menu</summary>
        <nav aria-label="Mobile navigation"><NavigationLinks /></nav>
      </details>
    </header>
  );
}
