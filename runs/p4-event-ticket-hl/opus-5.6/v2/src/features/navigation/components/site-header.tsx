import { Search } from 'lucide-react';
import Image from 'next/image';
import { NotificationBellIcon, SparkleLogoIcon } from '@/components/icons/event-icons';
import { MobileNavigationMenu } from '@/features/navigation/components/mobile-navigation-menu';
import {
  CREATE_EVENT_LINK,
  PRIMARY_NAVIGATION_LINKS,
} from '@/features/navigation/navigation-links';
import type { ViewerProfile } from '@/types/event';

const FOCUS_RING =
  'rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary/70';

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header className="relative flex h-[52px] items-center gap-2 pr-4 pl-[17px] text-sm font-medium text-tertiary max-md:h-15 md:gap-4">
      <a
        href="#home"
        aria-label="Home"
        className={`flex items-center justify-center max-md:-ml-3 max-md:size-11 hover:text-primary ${FOCUS_RING}`}
      >
        <SparkleLogoIcon />
      </a>

      {/* Aligned with the page column once the viewport is wide enough to clear the logo. */}
      <nav
        aria-label="Primary"
        className="hidden items-center gap-5 md:flex lg:absolute lg:left-[max(3.5rem,calc(50%-464px))]"
      >
        {PRIMARY_NAVIGATION_LINKS.map(({ label, href, Icon }) => (
          <a
            key={href}
            href={href}
            className={`flex items-center gap-2 py-1 hover:text-primary ${FOCUS_RING}`}
          >
            <Icon aria-hidden="true" className="size-4" />
            {label}
          </a>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-2 md:gap-4">
        <span className="font-normal max-md:hidden">{viewer.clockDisplay}</span>
        <a
          href={CREATE_EVENT_LINK.href}
          className={`text-secondary hover:text-primary max-md:hidden ${FOCUS_RING}`}
        >
          {CREATE_EVENT_LINK.label}
        </a>
        <a
          href="#search"
          aria-label="Search"
          className={`flex items-center justify-center max-md:size-11 hover:text-primary ${FOCUS_RING}`}
        >
          <Search aria-hidden="true" strokeWidth={2.25} className="size-4" />
        </a>
        <a
          href="#notifications"
          aria-label={`Notifications, ${viewer.unreadNotifications} unread`}
          className={`flex items-center justify-center max-md:size-11 hover:text-primary ${FOCUS_RING}`}
        >
          <NotificationBellIcon />
        </a>
        <Image
          src={viewer.avatarUrl}
          alt={viewer.name}
          width={24}
          height={24}
          className="size-6 rounded-full"
        />
        <MobileNavigationMenu clockDisplay={viewer.clockDisplay} />
      </div>
    </header>
  );
}
