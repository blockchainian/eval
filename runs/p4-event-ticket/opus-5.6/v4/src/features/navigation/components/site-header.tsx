import { Bell, Search } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { SiteMenu } from '@/features/navigation/components/site-menu';
import { formatNotificationsLabel, primarySiteLinks } from '@/features/navigation/site-links';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';

const focusRingClassName =
  'rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary';

// Negative margins enlarge the hit area without moving the visible icon.
const iconLinkClassName = cn(
  focusRingClassName,
  'relative -m-1.5 p-1.5 text-icon-tertiary transition-colors hover:text-primary',
);

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header className="flex h-14 items-center px-4 pb-1 text-sm font-medium whitespace-nowrap">
      <Link
        href="/"
        aria-label="Home"
        className={cn(
          focusRingClassName,
          '-ml-3 flex size-11 shrink-0 items-center justify-center text-icon-tertiary transition-colors hover:text-primary md:ml-0 md:size-5',
        )}
      >
        <StarLogo />
      </Link>

      <PrimaryNavigation />

      <div className="ml-auto flex shrink-0 items-center gap-4">
        <ViewerLinks
          clockDisplay={viewer.clockDisplay}
          unreadNotificationCount={viewer.unreadNotifications}
        />

        <Image
          src={viewer.avatarUrl}
          alt={viewer.name}
          width={24}
          height={24}
          className="size-6 rounded-full object-cover"
        />

        <SiteMenu
          clockDisplay={viewer.clockDisplay}
          unreadNotificationCount={viewer.unreadNotifications}
        />
      </div>
    </header>
  );
}

function PrimaryNavigation() {
  // The margin aligns the nav with the 976px page column (half of it, minus the
  // column's 24px padding, plus the logo and header padding) and keeps at least
  // 24px clear of the logo on narrower screens.
  return (
    <nav
      aria-label="Primary"
      className="ml-[max(24px,calc(50%-484px))] hidden shrink-0 items-center gap-5 md:flex"
    >
      {primarySiteLinks.map(({ label, href, Icon }) => (
        <a
          key={href}
          href={href}
          className={cn(
            focusRingClassName,
            'flex items-center gap-2 py-1 text-tertiary transition-colors hover:text-primary',
          )}
        >
          <Icon className="size-4 text-icon-tertiary" />
          {label}
        </a>
      ))}
    </nav>
  );
}

function ViewerLinks({
  clockDisplay,
  unreadNotificationCount,
}: {
  clockDisplay: string;
  unreadNotificationCount: number;
}) {
  return (
    <div className="hidden items-center gap-4 md:flex">
      <span className="font-normal text-tertiary">{clockDisplay}</span>

      <a
        href="#create-event"
        className={cn(
          focusRingClassName,
          'py-1 text-secondary transition-colors hover:text-primary',
        )}
      >
        Create Event
      </a>

      <a href="#search" aria-label="Search" className={iconLinkClassName}>
        <Search className="size-4" />
      </a>

      <a
        href="#notifications"
        aria-label={formatNotificationsLabel(unreadNotificationCount)}
        className={iconLinkClassName}
      >
        <Bell className="size-4" />
        {unreadNotificationCount > 0 && (
          <span className="absolute top-1 right-1 size-2 rounded-full bg-event" />
        )}
      </a>
    </div>
  );
}

function StarLogo() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="size-5">
      <path d="M10 0Q11.5 8.5 20 10Q11.5 11.5 10 20Q8.5 11.5 0 10Q8.5 8.5 10 0Z" />
    </svg>
  );
}
