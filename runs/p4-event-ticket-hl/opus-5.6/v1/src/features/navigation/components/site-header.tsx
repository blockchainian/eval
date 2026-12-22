import { Bell, Search } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { MobileNavigationMenu } from '@/features/navigation/components/mobile-navigation-menu';
import {
  CREATE_EVENT_HREF,
  NAVIGATION_DESTINATIONS,
} from '@/features/navigation/navigation-destinations';
import type { ViewerProfile } from '@/types/event';

const iconLinkClassName =
  'flex size-11 items-center justify-center rounded-lg text-tertiary hover:text-primary lg:size-6';

interface SiteHeaderProps {
  viewer: Pick<ViewerProfile, 'name' | 'avatarUrl' | 'clockDisplay' | 'unreadNotifications'>;
}

export function SiteHeader({ viewer }: SiteHeaderProps) {
  const notificationsLabel =
    viewer.unreadNotifications > 0
      ? `Notifications, ${viewer.unreadNotifications} unread`
      : 'Notifications';

  return (
    <header className="relative flex h-14 items-center gap-2 px-2 text-sm font-medium lg:h-[52px] lg:px-4">
      <Link href="/" aria-label="Home" className={iconLinkClassName}>
        <svg aria-hidden viewBox="0 0 20 20" className="size-5 fill-current">
          <path d="M10 0.8c.7 5.6 3.6 8.500 9.200 9.200-5.600.7-8.500 3.600-9.200 9.200-.7-5.600-3.600-8.500-9.200-9.200 5.600-.7 8.500-3.600 9.200-9.200Z" />
        </svg>
      </Link>

      {/* Aligned with the 928px content column once the viewport leaves room for it. */}
      <nav
        aria-label="Main"
        className="hidden items-center gap-3 md:flex lg:ml-6 lg:gap-5 xl:absolute xl:left-[calc(50%-464px)] xl:ml-0"
      >
        {NAVIGATION_DESTINATIONS.map(({ label, href, icon: DestinationIcon }) => (
          <a
            key={href}
            href={href}
            className="flex h-11 items-center gap-2 rounded-lg text-tertiary hover:text-primary lg:h-6"
          >
            <DestinationIcon aria-hidden className="size-4" />
            {label}
          </a>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-2 lg:gap-3">
        <span className="hidden font-normal text-tertiary lg:mr-1 lg:inline">
          {viewer.clockDisplay}
        </span>
        <a
          href={CREATE_EVENT_HREF}
          className="hidden h-11 items-center rounded-lg px-1 text-secondary hover:text-primary md:flex lg:h-6 lg:px-0"
        >
          Create Event
        </a>
        <a href="#search" aria-label="Search" className={iconLinkClassName}>
          <Search aria-hidden className="size-[17px]" />
        </a>
        <a href="#notifications" aria-label={notificationsLabel} className={iconLinkClassName}>
          <Bell aria-hidden className="size-[17px]" />
        </a>
        <a href="#profile" aria-label={`${viewer.name} profile`} className={iconLinkClassName}>
          <Image
            src={viewer.avatarUrl}
            alt=""
            width={24}
            height={24}
            className="size-6 rounded-full"
          />
        </a>
        <MobileNavigationMenu clockDisplay={viewer.clockDisplay} />
      </div>
    </header>
  );
}
