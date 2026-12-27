import { Bell, Search } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

import { MobileNavigationMenu } from '@/features/navigation/components/mobile-navigation-menu';
import { createEventLink, navigationLinks } from '@/features/navigation/navigation-links';
import type { ViewerProfile } from '@/types/event';

const focusRingClassName =
  'outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/60';

// Negative margins from md up keep a 32px hit area around icons laid out as 16px.
const iconLinkClassName = `flex size-11 items-center justify-center rounded-lg text-tertiary md:-mx-2 md:size-8 ${focusRingClassName}`;

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  const hasUnreadNotifications = viewer.unreadNotifications > 0;

  return (
    <header className="relative flex h-13 items-center justify-between px-4">
      <Link
        href="/"
        aria-label="Home"
        className={`-ml-3 flex size-11 items-center justify-center rounded-lg text-tertiary md:ml-0 md:size-4.5 md:rounded-sm ${focusRingClassName}`}
      >
        <StarLogo />
      </Link>

      <nav
        aria-label="Main"
        className="absolute inset-y-0 left-[max(3.5rem,calc(50%-464px))] hidden items-center gap-5 md:flex"
      >
        {navigationLinks.map(({ label, href, icon: Icon }) => (
          <a
            key={href}
            href={href}
            className={`flex items-center gap-2 rounded-sm text-sm font-medium text-tertiary ${focusRingClassName}`}
          >
            <Icon aria-hidden className="size-4" />
            {label}
          </a>
        ))}
      </nav>

      <div className="-mr-3 flex items-center gap-2 md:mr-0 md:gap-4">
        <span className="hidden whitespace-nowrap text-sm text-tertiary md:block">
          {viewer.clockDisplay}
        </span>

        <a
          href={createEventLink.href}
          className={`hidden whitespace-nowrap rounded-sm text-sm font-medium text-secondary md:block ${focusRingClassName}`}
        >
          {createEventLink.label}
        </a>

        <a href="#search" aria-label="Search" className={iconLinkClassName}>
          <Search aria-hidden className="size-4" />
        </a>

        <a
          href="#notifications"
          aria-label={
            hasUnreadNotifications
              ? `Notifications, ${viewer.unreadNotifications} unread`
              : 'Notifications'
          }
          className={iconLinkClassName}
        >
          <span className="relative">
            <Bell aria-hidden className="size-4" />

            {hasUnreadNotifications && (
              <span className="absolute -right-0.5 -top-0.5 size-1.5 rounded-full bg-countdown" />
            )}
          </span>
        </a>

        <a
          href="#profile"
          aria-label={`Profile: ${viewer.name}`}
          className={`flex size-11 items-center justify-center rounded-full md:size-6 ${focusRingClassName}`}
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
    </header>
  );
}

function StarLogo() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="size-4.5">
      <path d="M12 0C12.8 7.6 16.4 11.2 24 12C16.4 12.8 12.8 16.4 12 24C11.2 16.4 7.6 12.8 0 12C7.6 11.2 11.2 7.6 12 0Z" />
    </svg>
  );
}
