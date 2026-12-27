import { Bell, Search } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { MobileMenu } from '@/features/navigation/mobile-menu';
import { createEventLink, navigationLinks } from '@/features/navigation/navigation-links';
import type { ViewerProfile } from '@/types/event';

const iconButtonClassName =
  'relative inline-flex size-8 items-center justify-center rounded-full text-(--text-tertiary) hover:text-(--text-primary) max-md:size-11';

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header className="relative flex h-13 items-center gap-6 px-4 max-md:h-15">
      {/* Brand mark */}
      <Link
        href="/"
        aria-label="Home"
        className="inline-flex size-5 items-center justify-center text-(--text-tertiary) max-md:size-11"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-5">
          <path d="M12 1c1.2 6.6 4.4 9.8 11 11-6.6 1.2-9.8 4.4-11 11-1.2-6.6-4.4-9.8-11-11 6.6-1.2 9.8-4.4 11-11Z" />
        </svg>
      </Link>

      {/* Primary navigation, aligned with the content column on wide screens */}
      <nav aria-label="Primary" className="max-md:hidden xl:absolute xl:left-[calc(50%-29rem)]">
        <ul className="flex items-center gap-5">
          {navigationLinks.map(({ label, href, Icon }) => (
            <li key={label}>
              <a
                href={href}
                className="flex items-center gap-2 text-sm font-medium text-(--text-tertiary) hover:text-(--text-primary)"
              >
                <Icon aria-hidden="true" className="size-4" />
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {/* Viewer tools */}
      <div className="ml-auto flex items-center gap-2 md:gap-px">
        <span className="mr-4 text-sm text-(--text-tertiary) max-lg:hidden">
          {viewer.clockDisplay}
        </span>
        <a
          href={createEventLink.href}
          className="mr-[7px] text-sm font-medium text-(--text-primary) max-md:hidden"
        >
          {createEventLink.label}
        </a>

        <button type="button" aria-label="Search" className={iconButtonClassName}>
          <Search aria-hidden="true" className="size-4" />
        </button>
        <button
          type="button"
          aria-label={`Notifications, ${viewer.unreadNotifications} unread`}
          className={iconButtonClassName}
        >
          <Bell aria-hidden="true" className="size-4" />
          {viewer.unreadNotifications > 0 && (
            <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-(--accent-event)" />
          )}
        </button>
        <Image
          src={viewer.avatarUrl}
          alt={viewer.name}
          width={24}
          height={24}
          className="size-6 rounded-full md:ml-[7px]"
        />

        <MobileMenu />
      </div>
    </header>
  );
}
