'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useRef, useState } from 'react';
import { Bell, CalendarDays, Compass, Menu, Search, Ticket } from 'lucide-react';
import type { ViewerProfile } from '@/types/event';

type NavigationViewer = Pick<
  ViewerProfile,
  'clockDisplay' | 'name' | 'avatarUrl' | 'unreadNotifications'
>;

export function EventNavigation({ viewer }: { viewer: NavigationViewer }) {
  const [isOpen, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  return (
    <header
      className="relative flex h-13 items-center justify-between px-4 text-sm font-medium text-muted"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && isOpen) {
          setOpen(false);
          menuButton.current?.focus();
        }
      }}
    >
      <Link href="/" aria-label="Home" className="grid size-11 place-items-center md:size-5">
        <svg viewBox="0 0 24 24" width="20" fill="currentColor" aria-hidden>
          <path d="M12 0Q13 11 24 12Q13 13 12 24Q11 13 0 12Q11 11 12 0" />
        </svg>
      </Link>

      <button
        ref={menuButton}
        aria-label="Menu"
        aria-controls="navigation"
        aria-expanded={isOpen}
        onClick={() => setOpen(!isOpen)}
        className="order-last grid size-11 place-items-center md:hidden"
      >
        <Menu />
      </button>
      <nav
        id="navigation"
        className={`${
          isOpen ? 'flex' : 'hidden'
        } absolute z-10 gap-2 max-md:top-full max-md:right-4 max-md:flex-col max-md:rounded-xl max-md:bg-white max-md:p-3 max-md:shadow-lg md:left-[max(60px,50%-464px)] md:flex md:gap-5`}
      >
        {[
          { label: 'Events', Icon: Ticket, href: '/' },
          { label: 'Calendars', Icon: CalendarDays, href: 'https://lu.ma/calendars' },
          { label: 'Discover', Icon: Compass, href: 'https://lu.ma/discover' },
        ].map(({ label, Icon, href }) => (
          <Link
            key={label}
            href={href}
            className="flex items-center gap-2 hover:text-black max-md:min-h-11"
          >
            <Icon size={16} />
            {label}
          </Link>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-4 max-md:mr-3">
        <span className="hidden font-normal lg:block">{viewer.clockDisplay}</span>
        <a href="https://lu.ma/create" className="flex min-h-11 items-center text-secondary">
          Create Event
        </a>
        <a href="https://lu.ma/search" aria-label="Search" className="hidden md:block">
          <Search size={17} />
        </a>
        <a
          href="https://lu.ma/notifications"
          aria-label={`${viewer.unreadNotifications} unread notifications`}
          className="hidden md:block"
        >
          <Bell size={17} />
        </a>
        <Image
          src={viewer.avatarUrl}
          alt={viewer.name}
          width={24}
          height={24}
          className="rounded-full"
        />
      </div>
    </header>
  );
}
