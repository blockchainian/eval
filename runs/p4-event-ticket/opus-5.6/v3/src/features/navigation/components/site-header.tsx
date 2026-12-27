import Image from 'next/image';
import Link from 'next/link';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';
import { MobileNavigationMenu } from './mobile-navigation-menu';
import { NavigationLogoIcon, NotificationsIcon, SearchIcon } from './navigation-icons';
import { CREATE_EVENT_LINK, PRIMARY_NAVIGATION_LINKS } from './navigation-links';

const HEADER_LINK_CLASS_NAME =
  'rounded-md outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-neutral-900/60';

const HEADER_ICON_LINK_CLASS_NAME = cn(
  HEADER_LINK_CLASS_NAME,
  'relative flex size-11 shrink-0 items-center justify-center text-icon-muted md:size-6',
);

interface SiteHeaderProps {
  viewer: ViewerProfile;
}

export function SiteHeader({ viewer }: SiteHeaderProps) {
  return (
    <header className="relative flex h-13 items-center px-1 md:pr-4 md:pl-3.5">
      <Link href="/" aria-label="Home" className={HEADER_ICON_LINK_CLASS_NAME}>
        <NavigationLogoIcon />
      </Link>

      {/* From lg up, the navigation aligns with the centered 928px content column. */}
      <nav
        aria-label="Primary"
        className="ml-5 hidden items-center gap-5 md:flex lg:absolute lg:left-[calc(50%-464px)] lg:ml-0"
      >
        {PRIMARY_NAVIGATION_LINKS.map(({ label, href, Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              HEADER_LINK_CLASS_NAME,
              'flex h-6 items-center gap-2 text-sm font-medium text-tertiary',
            )}
          >
            <Icon className="shrink-0 text-icon-muted" />
            {label}
          </Link>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-2 whitespace-nowrap md:gap-4">
        <span className="hidden text-sm text-tertiary lg:inline">{viewer.clockDisplay}</span>

        <Link
          href={CREATE_EVENT_LINK.href}
          className={cn(
            HEADER_LINK_CLASS_NAME,
            'hidden h-6 items-center text-sm font-medium text-secondary md:flex',
          )}
        >
          {CREATE_EVENT_LINK.label}
        </Link>

        <Link
          href="#search"
          aria-label="Search"
          className={cn(HEADER_ICON_LINK_CLASS_NAME, 'md:-mx-1')}
        >
          <SearchIcon />
        </Link>

        <NotificationsLink unreadNotificationCount={viewer.unreadNotifications} />

        <Image
          src={viewer.avatarUrl}
          alt={viewer.name}
          width={24}
          height={24}
          className="size-6 shrink-0 rounded-full object-cover"
        />

        <MobileNavigationMenu clockDisplay={viewer.clockDisplay} />
      </div>
    </header>
  );
}

interface NotificationsLinkProps {
  unreadNotificationCount: number;
}

function NotificationsLink({ unreadNotificationCount }: NotificationsLinkProps) {
  const hasUnreadNotifications = unreadNotificationCount > 0;

  return (
    <Link
      href="#notifications"
      aria-label={
        hasUnreadNotifications
          ? `Notifications, ${unreadNotificationCount} unread`
          : 'Notifications'
      }
      className={cn(HEADER_ICON_LINK_CLASS_NAME, 'md:-mx-1')}
    >
      <span className="relative">
        <NotificationsIcon />

        {hasUnreadNotifications && (
          <span
            aria-hidden
            className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-event ring-2 ring-canvas"
          />
        )}
      </span>
    </Link>
  );
}
