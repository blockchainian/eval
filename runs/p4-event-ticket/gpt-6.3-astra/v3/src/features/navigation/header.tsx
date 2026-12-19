import { Bell, CalendarDays, Compass, Search, Ticket } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import type { ViewerProfile } from '@/types/event';
import { MobileMenu, NavDialog } from './nav-dialog';

const linkStyle = buttonVariants({
  variant: 'ghost',
  className: 'h-11 justify-start px-3 md:h-9 md:px-2.5 aria-[current=page]:text-black',
});

export function Header({ viewer }: { viewer: ViewerProfile }) {
  const secondary = (
    <>
      <a className={linkStyle} href="#registration"><CalendarDays size={17} /> Calendars</a>
      <a className={linkStyle} href="#community"><Compass size={17} /> Discover</a>
    </>
  );
  const create = (
    <NavDialog label="Create Event" className={linkStyle}>
      Event creation is unavailable in this preview.
    </NavDialog>
  );

  return (
    <header className="mx-auto flex h-16 max-w-[1320px] items-center gap-2 px-4 text-sm text-(--text-secondary) md:px-6">
      <Link href="/" aria-label="Home" className="grid size-11 place-items-center rounded-full text-black transition-colors hover:bg-black/5">
        <svg width="25" height="25" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="M12 0C13.8 8.4 15.6 10.2 24 12C15.6 13.8 13.8 15.6 12 24C10.2 15.6 8.4 13.8 0 12C8.4 10.2 10.2 8.4 12 0Z" />
        </svg>
      </Link>
      <nav aria-label="Primary" className="flex items-center gap-1">
        <Link href="/" aria-current="page" className={linkStyle}><Ticket size={17} /> Events</Link>
        <div className="hidden items-center gap-1 md:flex">{secondary}</div>
      </nav>
      <div className="ml-auto hidden items-center gap-3 md:flex">
        <span className="hidden tabular-nums lg:inline">{viewer.clockDisplay}</span>
        {create}
      </div>
      <div className="ml-auto flex items-center gap-2 md:ml-0 md:gap-1">
        <NavDialog label="Search" icon={<Search size={19} />}>
          Use your browser’s Find command to search this event.
        </NavDialog>
        <NavDialog label="Notifications" icon={<Bell size={19} />}>
          Unread notifications: {viewer.unreadNotifications}
        </NavDialog>
        <Image src={viewer.avatarUrl} alt={viewer.name} width={30} height={30} className="rounded-full md:ml-2" />
        <MobileMenu>
          {secondary}
          {create}
          <span className="px-3 py-2 text-sm tabular-nums lg:hidden">{viewer.clockDisplay}</span>
        </MobileMenu>
      </div>
    </header>
  );
}
