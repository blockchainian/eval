import Image from 'next/image';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';
import { MobileNavigationMenu } from './mobile-navigation-menu';
import { NotificationBellIcon, SearchIcon, SparkleLogo } from './navigation-icons';
import { navigationLinks } from './navigation-links';

const headerLinkClassName =
  'flex items-center rounded-md outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-secondary motion-reduce:transition-none';

const iconLinkClassName = cn(headerLinkClassName, 'relative size-11 justify-center md:size-8');

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header className="flex h-13 w-full items-center px-4 text-sm text-tertiary">
      {/* The logo column widens so the navigation aligns with the centered 960px page container. */}
      <div className="shrink-0 md:w-[max(3rem,calc(50%-29rem))]">
        <a
          href="#"
          aria-label="Home"
          className={cn(headerLinkClassName, '-ml-[13px] size-11 justify-center')}
        >
          <SparkleLogo className="size-[18px]" />
        </a>
      </div>

      <DesktopNavigation />

      <ViewerToolbar viewer={viewer} />
    </header>
  );
}

function DesktopNavigation() {
  return (
    <nav aria-label="Primary" className="hidden md:block">
      <ul className="flex items-center gap-5">
        {navigationLinks.map(({ label, href, Icon }) => (
          <li key={label}>
            <a href={href} className={cn(headerLinkClassName, 'h-8 gap-2 font-medium')}>
              <Icon className="size-4" />
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ViewerToolbar({ viewer }: { viewer: ViewerProfile }) {
  const hasUnreadNotifications = viewer.unreadNotifications > 0;

  return (
    <div className="-mr-3 ml-auto flex items-center gap-2 whitespace-nowrap md:mr-0 md:gap-0">
      <span className="mr-4.5 hidden md:inline">{viewer.clockDisplay}</span>

      <a
        href="#"
        className={cn(headerLinkClassName, 'mr-2 hidden h-8 font-medium text-secondary md:flex')}
      >
        Create Event
      </a>

      <a href="#" aria-label="Search" className={iconLinkClassName}>
        <SearchIcon className="size-4" />
      </a>

      <a
        href="#"
        aria-label={
          hasUnreadNotifications
            ? `Notifications, ${viewer.unreadNotifications} unread`
            : 'Notifications'
        }
        className={iconLinkClassName}
      >
        <NotificationBellIcon className="size-4" />

        {hasUnreadNotifications && (
          <span className="absolute top-2.5 right-2.5 size-2 rounded-full bg-event ring-2 ring-canvas md:top-1 md:right-1" />
        )}
      </a>

      <a
        href="#"
        aria-label={`${viewer.name} profile`}
        className={cn(
          headerLinkClassName,
          'size-11 justify-center rounded-full md:ml-2 md:size-6',
        )}
      >
        <Image
          src={viewer.avatarUrl}
          alt=""
          width={24}
          height={24}
          className="size-6 rounded-full object-cover"
        />
      </a>

      <MobileNavigationMenu clockDisplay={viewer.clockDisplay} />
    </div>
  );
}
