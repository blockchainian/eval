import { Bell, CalendarDays, Compass, Search, Sparkle, Ticket } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { MobileMenu } from '@/features/navigation/mobile-menu';
import { createEventLink, navigationLinks } from '@/features/navigation/navigation-links';

interface SiteHeaderProps {
  clockDisplay: string;
  unreadNotifications: number;
  viewerName: string;
  viewerAvatarUrl: string;
}

const navigationIcons = { Events: Ticket, Calendars: CalendarDays, Discover: Compass };

const focusRing = 'rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ink/30';
const iconLinkClassName = `relative flex size-11 items-center justify-center text-muted hover:text-ink md:size-4 ${focusRing}`;

export function SiteHeader({ clockDisplay, unreadNotifications, viewerName, viewerAvatarUrl }: SiteHeaderProps) {
  const notificationsLabel = unreadNotifications > 0 ? `Notifications, ${unreadNotifications} unread` : 'Notifications';

  return (
    <header className="flex h-14 items-center px-4 text-sm font-medium md:h-[52px]">
      {/* Logo */}
      <Link href="/" aria-label="Home" className={`flex size-11 shrink-0 items-center text-muted md:size-[18px] ${focusRing}`}>
        <Sparkle aria-hidden fill="currentColor" className="size-[18px]" />
      </Link>

      {/* The margin lines the navigation up with the left edge of the centered content column */}
      <nav aria-label="Primary" className="hidden md:ml-[max(1.5rem,calc(50%-482px))] md:block">
        <ul className="flex gap-[21px]">
          {navigationLinks.map((link) => {
            const NavigationIcon = navigationIcons[link.label];
            return (
              <li key={link.href}>
                <a href={link.href} className={`flex items-center gap-2 text-muted hover:text-ink ${focusRing}`}>
                  <NavigationIcon aria-hidden className="size-4" />
                  {link.label}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Viewer tools */}
      <div className="ml-auto flex items-center gap-2 md:gap-4">
        <span className="hidden whitespace-nowrap font-normal text-muted md:block">{clockDisplay}</span>
        <a href={createEventLink.href} className={`hidden whitespace-nowrap text-soft hover:text-ink md:block ${focusRing}`}>
          {createEventLink.label}
        </a>
        <a href="#search" aria-label="Search" className={iconLinkClassName}>
          <Search aria-hidden className="size-5 md:size-4" />
        </a>
        <a href="#notifications" aria-label={notificationsLabel} className={iconLinkClassName}>
          <Bell aria-hidden className="size-5 md:size-4" />
          {unreadNotifications > 0 && (
            <span aria-hidden className="absolute top-2.5 right-2.5 size-2 rounded-full bg-event md:-top-0.5 md:-right-0.5 md:size-1.5" />
          )}
        </a>
        <a href="#profile" className={`flex size-11 items-center justify-center md:size-6 ${focusRing}`}>
          <Image src={viewerAvatarUrl} alt={viewerName} width={24} height={24} className="size-6 rounded-full object-cover" />
        </a>
        <MobileMenu />
      </div>
    </header>
  );
}
