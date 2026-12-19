import { Bell, Search } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Button, buttonVariants } from '@/components/ui/button';
import { BrandMark } from '@/features/navigation/components/brand-mark';
import { MobileNavMenu } from '@/features/navigation/components/mobile-nav-menu';
import { CREATE_EVENT_HREF, NAV_ITEMS } from '@/features/navigation/nav-items';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';

type SiteHeaderProps = {
  viewer: Pick<ViewerProfile, 'name' | 'avatarUrl' | 'clockDisplay' | 'unreadNotifications'>;
};

const iconButtonClassName = 'size-9 rounded-full text-ink-secondary max-md:size-11';

export function SiteHeader({ viewer }: SiteHeaderProps) {
  const notificationsLabel =
    viewer.unreadNotifications > 0
      ? `Notifications (${viewer.unreadNotifications} unread)`
      : 'Notifications';

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-2 px-4 md:gap-6 md:px-5">
        <Link
          href="/"
          aria-label="Home"
          className="inline-flex size-9 items-center justify-center rounded-full text-ink-secondary transition-colors hover:text-ink max-md:size-11"
        >
          <BrandMark className="size-5" />
        </Link>

        <nav aria-label="Primary" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {NAV_ITEMS.map(({ label, href, icon: Icon, isActive }) => (
              <li key={label}>
                <Link
                  href={href}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors hover:bg-control/70 hover:text-ink',
                    isActive ? 'text-ink' : 'text-ink-secondary',
                  )}
                >
                  <Icon aria-hidden className="size-4" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-1 max-md:gap-2">
          <span className="hidden pr-2 text-sm text-ink-secondary tabular-nums lg:inline">
            {viewer.clockDisplay}
          </span>
          <Link
            href={CREATE_EVENT_HREF}
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'sm' }),
              'hidden text-sm text-ink-secondary md:inline-flex',
            )}
          >
            Create Event
          </Link>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Search"
            className={cn(iconButtonClassName, 'max-md:hidden')}
          >
            <Search aria-hidden className="size-[18px]" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={notificationsLabel}
            className={cn(iconButtonClassName, 'relative')}
          >
            <Bell aria-hidden className="size-[18px]" />
            {viewer.unreadNotifications > 0 ? (
              <span aria-hidden className="absolute top-2 right-2 size-2 rounded-full bg-event" />
            ) : null}
          </Button>
          <Image
            src={viewer.avatarUrl}
            alt={viewer.name}
            width={28}
            height={28}
            className="size-7 rounded-full object-cover ring-1 ring-hairline md:ml-1"
          />
          <div className="md:hidden">
            <MobileNavMenu />
          </div>
        </div>
      </div>
    </header>
  );
}
