import { Bell, Search } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { MobileMenu } from '@/features/navigation/components/mobile-menu';
import { navigationLinks } from '@/features/navigation/navigation-links';
import type { ViewerProfile } from '@/types/event';

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  const hasUnreadNotifications = viewer.unreadNotifications > 0;
  const notificationsLabel = hasUnreadNotifications
    ? `Notifications, ${viewer.unreadNotifications} unread`
    : 'Notifications';

  return (
    <header className="flex h-14 items-center justify-between gap-2 px-4">
      <div className="flex min-w-0 items-center gap-4">
        <Link
          href="/"
          aria-label="Home"
          className="grid size-9 shrink-0 place-items-center rounded-lg text-ink-secondary transition-colors outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/70 max-md:-ml-2.5 max-md:size-11"
        >
          <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="size-5">
            <path d="M12 1c.9 6.6 4.4 10.1 11 11-6.6.9-10.1 4.4-11 11-.9-6.6-4.4-10.1-11-11 6.6-.9 10.1-4.4 11-11Z" />
          </svg>
        </Link>

        <nav aria-label="Primary" className="max-md:hidden">
          <ul className="flex items-center gap-1">
            {navigationLinks.map(({ label, href, Icon, isActive }) => (
              <li key={label}>
                <Link
                  href={href}
                  aria-current={isActive ? 'page' : undefined}
                  className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-ink-secondary transition-colors outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/70 active:bg-control aria-[current=page]:text-ink"
                >
                  <Icon aria-hidden className="size-4" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span className="text-sm whitespace-nowrap text-ink-secondary tabular-nums max-md:hidden">
          {viewer.clockDisplay}
        </span>
        <Button variant="ghost" className="px-2 text-ink max-md:hidden">
          Create Event
        </Button>

        <Button variant="ghost" size="icon" aria-label="Search" className="text-ink-secondary">
          <Search aria-hidden className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={notificationsLabel}
          className="relative text-ink-secondary"
        >
          <Bell aria-hidden className="size-4" />
          {hasUnreadNotifications && (
            <span
              aria-hidden
              className="absolute top-1/4 right-1/4 size-2 rounded-full bg-red-600 ring-2 ring-canvas"
            />
          )}
        </Button>

        <Image
          src={viewer.avatarUrl}
          alt={viewer.name}
          width={32}
          height={32}
          className="size-8 rounded-full"
        />
        <MobileMenu clockDisplay={viewer.clockDisplay} />
      </div>
    </header>
  );
}
