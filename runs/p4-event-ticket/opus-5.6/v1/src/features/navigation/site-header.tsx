import { Bell, Search } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { MobileNavigationMenu } from '@/features/navigation/mobile-navigation-menu';
import { navigationLinks } from '@/features/navigation/navigation-links';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';

interface SiteHeaderProps {
  viewer: Pick<ViewerProfile, 'name' | 'avatarUrl' | 'clockDisplay' | 'unreadNotifications'>;
}

export function SiteHeader({ viewer }: SiteHeaderProps) {
  const hasUnreadNotifications = viewer.unreadNotifications > 0;
  const notificationsLabel = hasUnreadNotifications
    ? `Notifications, ${viewer.unreadNotifications} unread`
    : 'Notifications';

  return (
    <header className="relative flex h-15 items-center gap-2 px-2 md:h-14 md:px-4">
      <Link
        href="/"
        aria-label="Home"
        className="flex size-9 items-center justify-center rounded-lg text-ink-muted transition-colors hover:text-ink focus-ring max-md:size-11"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="currentColor">
          <path d="M12 1c.9 6.6 4.4 10.1 11 11-6.6.9-10.1 4.4-11 11-.9-6.6-4.4-10.1-11-11 6.6-.9 10.1-4.4 11-11Z" />
        </svg>
      </Link>

      <nav aria-label="Primary" className="hidden md:block">
        <ul className="flex items-center gap-1">
          {navigationLinks.map(({ label, href, icon: LinkIcon, isCurrentPage }) => (
            <li key={label}>
              <Link
                href={href}
                aria-current={isCurrentPage ? 'page' : undefined}
                className={cn(
                  'flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors hover:text-ink focus-ring',
                  isCurrentPage ? 'text-ink' : 'text-ink-muted',
                )}
              >
                <LinkIcon aria-hidden className="size-4" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="ml-auto flex items-center gap-2">
        <span className="hidden px-1 text-sm text-ink-muted tabular-nums md:inline">
          {viewer.clockDisplay}
        </span>

        <Button variant="ghost" className="hidden px-2 text-ink md:inline-flex">
          Create Event
        </Button>

        <Button variant="ghost" size="icon" aria-label="Search">
          <Search aria-hidden className="size-4" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          aria-label={notificationsLabel}
          className="relative"
        >
          <Bell aria-hidden className="size-4" />
          {hasUnreadNotifications && (
            <span
              aria-hidden
              className="absolute top-2 right-2 size-2 rounded-full bg-red-600 ring-2 ring-canvas"
            />
          )}
        </Button>

        <Image
          src={viewer.avatarUrl}
          alt={viewer.name}
          width={28}
          height={28}
          className="size-7 rounded-full"
        />

        <MobileNavigationMenu clockDisplay={viewer.clockDisplay} />
      </div>
    </header>
  );
}
