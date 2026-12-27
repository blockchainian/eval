import { Bell, CalendarDays, Compass, Search, Sparkle, Ticket } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { MobileNavigationMenu } from '@/features/event/mobile-navigation-menu';
import type { ViewerProfile } from '@/types/event';

const navigationLinks = [
  { label: 'Events', href: '#events', NavigationIcon: Ticket },
  { label: 'Calendars', href: '#calendars', NavigationIcon: CalendarDays },
  { label: 'Discover', href: '#discover', NavigationIcon: Compass },
];

const createEventLink = { label: 'Create Event', href: '#create-event' };

const iconLinkClassName =
  'relative flex size-11 items-center justify-center rounded-lg text-tertiary hover:text-primary md:size-8';

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  const menuLinks = [...navigationLinks, createEventLink].map(({ label, href }) => ({ label, href }));

  return (
    <header className="relative flex h-[3.25rem] items-center justify-between px-2 md:px-4">
      <Link href="/" aria-label="Home" className={iconLinkClassName}>
        <Sparkle aria-hidden className="size-4 fill-current" />
      </Link>

      {/* Primary navigation, aligned with the content column on wide screens */}
      <nav
        aria-label="Main"
        className="hidden items-center gap-5 md:mr-auto md:ml-4 md:flex min-[75rem]:absolute min-[75rem]:left-[calc(50%-29rem)] min-[75rem]:ml-0"
      >
        {navigationLinks.map(({ label, href, NavigationIcon }) => (
          <a
            key={label}
            href={href}
            className="flex items-center gap-2 text-sm font-medium text-tertiary hover:text-primary"
          >
            <NavigationIcon aria-hidden className="size-4" />
            {label}
          </a>
        ))}
      </nav>

      {/* Viewer tools */}
      <div className="flex items-center gap-2 md:gap-1">
        <span className="mr-3 hidden text-sm text-tertiary lg:block">{viewer.clockDisplay}</span>
        <a
          href={createEventLink.href}
          className="mr-2 hidden text-sm font-medium text-primary md:block"
        >
          {createEventLink.label}
        </a>

        <a href="#search" aria-label="Search" className={iconLinkClassName}>
          <Search aria-hidden className="size-4" />
        </a>
        <a
          href="#notifications"
          aria-label={
            viewer.unreadNotifications > 0
              ? `Notifications, ${viewer.unreadNotifications} unread`
              : 'Notifications'
          }
          className={iconLinkClassName}
        >
          <Bell aria-hidden className="size-4" />
          {viewer.unreadNotifications > 0 && (
            <span className="absolute top-2 right-2 size-2 rounded-full bg-countdown md:top-1 md:right-1" />
          )}
        </a>

        <Image
          src={viewer.avatarUrl}
          alt={viewer.name}
          width={24}
          height={24}
          className="size-6 rounded-full md:ml-1"
        />

        <MobileNavigationMenu menuLinks={menuLinks} />
      </div>
    </header>
  );
}
