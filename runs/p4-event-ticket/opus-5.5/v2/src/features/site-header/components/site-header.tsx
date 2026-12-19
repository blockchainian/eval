import { Bell, Search } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Button, buttonVariants } from '@/components/ui/button';
import { BrandMark } from '@/features/site-header/components/brand-mark';
import { MobileNavMenu } from '@/features/site-header/components/mobile-nav-menu';
import { CREATE_EVENT_HREF, NAV_ITEMS } from '@/features/site-header/nav-items';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';

interface SiteHeaderProps {
  viewer: Pick<ViewerProfile, 'name' | 'avatarUrl' | 'clockDisplay' | 'unreadNotifications'>;
}

const iconButtonClassName = 'text-fg-secondary hover:text-fg max-md:size-11';

export function SiteHeader({ viewer }: SiteHeaderProps) {
  const notificationsLabel =
    viewer.unreadNotifications > 0
      ? `Notifications (${viewer.unreadNotifications} unread)`
      : 'Notifications';

  return (
    <header className="w-full">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-3 md:h-16 md:px-5">
        <div className="flex min-w-0 items-center gap-2 md:gap-6">
          <Link
            href="/"
            aria-label="Home"
            className="flex size-11 items-center justify-center rounded-lg text-fg-secondary transition-colors hover:text-fg md:size-9"
          >
            <BrandMark className="size-5" />
          </Link>
          <nav aria-label="Primary" className="hidden md:block">
            <ul className="flex items-center gap-1">
              {NAV_ITEMS.map(({ label, href, icon: Icon, current }) => (
                <li key={label}>
                  <Link
                    href={href}
                    aria-current={current ? 'page' : undefined}
                    className={cn(
                      'flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm font-medium transition-colors hover:bg-control/70',
                      current ? 'text-fg' : 'text-fg-secondary hover:text-fg',
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="flex items-center gap-2 md:gap-1">
          <span className="hidden text-sm text-fg-secondary tabular-nums md:inline md:pr-1">
            {viewer.clockDisplay}
          </span>
          <Link
            href={CREATE_EVENT_HREF}
            className={buttonVariants({
              variant: 'ghost',
              className: 'hidden font-medium text-fg-secondary hover:text-fg md:inline-flex',
            })}
          >
            Create Event
          </Link>
          <Button variant="ghost" size="icon" aria-label="Search" className={iconButtonClassName}>
            <Search className="size-[18px]" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={notificationsLabel}
            className={iconButtonClassName}
          >
            <Bell className="size-[18px]" aria-hidden="true" />
          </Button>
          <Image
            src={viewer.avatarUrl}
            alt={viewer.name}
            width={28}
            height={28}
            className="mx-1 size-7 rounded-full object-cover ring-1 ring-line"
          />
          <div className="md:hidden">
            <MobileNavMenu />
          </div>
        </div>
      </div>
    </header>
  );
}
