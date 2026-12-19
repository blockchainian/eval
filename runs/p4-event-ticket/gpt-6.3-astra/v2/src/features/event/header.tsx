import Image from 'next/image';
import Link from 'next/link';
import { CalendarDays, Compass, Layers, Plus } from 'lucide-react';
import type { ViewerProfile } from '@/types/event';
import { HeaderPopup } from './header-popup';

function NavigationLinks() {
  return (
    <>
      <Link href="/" aria-current="page">
        <CalendarDays size={17} />
        Events
      </Link>
      <a href="https://luma.com/calendars">
        <Layers size={17} />
        Calendars
      </a>
      <a href="https://luma.com/discover">
        <Compass size={17} />
        Discover
      </a>
    </>
  );
}

export function Header({ viewer, title }: { viewer: ViewerProfile; title: string }) {
  const create = (
    <a href="https://luma.com/create">
      <Plus size={16} />
      Create Event
    </a>
  );

  return (
    <header className="topbar">
      <Link href="/" aria-label="Home">
        <svg width="26" height="26" viewBox="0 0 26 26" fill="currentColor" aria-hidden="true">
          <path d="M12 1Q13 -1 14 1Q15 11 25 12Q27 13 25 14Q15 15 14 25Q13 27 12 25Q11 15 1 14Q-1 13 1 12Q11 11 12 1" />
        </svg>
      </Link>
      <nav className="hidden md:flex">
        <NavigationLinks />
      </nav>
      <div className="ml-auto hidden items-center gap-6 md:flex">
        <span className="secondary hidden lg:block">{viewer.clockDisplay}</span>
        {create}
      </div>
      <div className="ml-auto flex items-center gap-2 md:ml-1">
        <HeaderPopup title="Search" eventTitle={title} />
        <HeaderPopup title="Notifications">
          <p>{viewer.unreadNotifications} unread notifications</p>
        </HeaderPopup>
        <Image
          src={viewer.avatarUrl}
          alt={viewer.name}
          width={32}
          height={32}
          className="rounded-full"
        />
        <HeaderPopup title="Menu">
          <nav className="mobile-links">
            <NavigationLinks />
            {create}
          </nav>
          <p className="secondary mt-4">{viewer.clockDisplay}</p>
        </HeaderPopup>
      </div>
    </header>
  );
}
