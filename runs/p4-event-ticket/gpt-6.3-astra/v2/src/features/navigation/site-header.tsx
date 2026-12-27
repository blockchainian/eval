import { Menu } from '@base-ui/react/menu';
import { Bell, CalendarDays, Compass, MenuIcon, Search, Ticket } from 'lucide-react';
import Image from 'next/image';
import type { ViewerProfile } from '@/types/event';

const navigationLinks = [
  { label: 'Events', href: 'https://luma.com/home', icon: Ticket },
  { label: 'Calendars', href: 'https://luma.com/calendars', icon: CalendarDays },
  { label: 'Discover', href: 'https://luma.com/discover', icon: Compass },
];

const createEventLink = { label: 'Create Event', href: 'https://luma.com/create' };

const headerIconLink =
  'relative grid size-11 place-items-center hover:text-black md:size-4';

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header className="flex h-[52px] items-center gap-2 px-2 text-sm font-semibold text-[#a1a4a6] md:px-4">
      <a
        href="https://luma.com/"
        aria-label="Luma home"
        className="grid size-11 place-items-center hover:text-black md:size-5"
      >
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
          <path d="M10 0Q10 10 20 10Q10 10 10 20Q10 10 0 10Q10 10 10 0" />
        </svg>
      </a>

      <nav
        aria-label="Main navigation"
        className="ml-[max(1rem,calc(50%_-_492px))] hidden gap-5 md:flex"
      >
        {navigationLinks.map(({ href, label, icon: Icon }) => (
          <a key={href} href={href} className="flex items-center gap-2 hover:text-black">
            <Icon aria-hidden="true" size={16} />
            {label}
          </a>
        ))}
      </nav>

      <MobileNavigation />

      <div className="ml-auto flex items-center gap-2 md:gap-4">
        <span className="hidden font-normal lg:inline">{viewer.clockDisplay}</span>
        <a href={createEventLink.href} className="hidden text-[#646668] hover:text-black md:inline">
          {createEventLink.label}
        </a>

        <a href="https://luma.com/search" aria-label="Search" className={headerIconLink}>
          <Search aria-hidden="true" size={18} />
        </a>
        <a
          href="https://luma.com/notifications"
          aria-label={`Notifications, ${viewer.unreadNotifications} unread`}
          className={headerIconLink}
        >
          <Bell aria-hidden="true" size={17} />
          {viewer.unreadNotifications > 0 && (
            <span className="absolute top-1 right-1 size-2 rounded-full bg-red-600 md:-top-1 md:-right-1" />
          )}
        </a>
        <a href="https://luma.com/settings" className="grid size-11 place-items-center md:size-6">
          <Image
            src={viewer.avatarUrl}
            alt={viewer.name}
            width={24}
            height={24}
            className="rounded-full"
          />
        </a>
      </div>
    </header>
  );
}

function MobileNavigation() {
  return (
    <Menu.Root>
      <Menu.Trigger aria-label="Navigation menu" className="grid size-11 place-items-center md:hidden">
        <MenuIcon size={20} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="start" sideOffset={4} className="z-50">
          <Menu.Popup className="grid min-w-48 gap-2 rounded-2xl bg-white p-2 text-sm font-medium shadow-lg">
            {[...navigationLinks, createEventLink].map(({ label, href }) => (
              <Menu.LinkItem
                key={href}
                href={href}
                className="flex min-h-11 items-center rounded-xl px-3 data-highlighted:bg-black/5"
              >
                {label}
              </Menu.LinkItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
