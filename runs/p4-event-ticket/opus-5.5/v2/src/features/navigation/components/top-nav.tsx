import { Bell, Search } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { BrandMark } from '@/features/navigation/components/brand-mark';
import { MobileNavMenu } from '@/features/navigation/components/mobile-nav-menu';
import { CREATE_EVENT_HREF, NAV_ITEMS } from '@/features/navigation/nav-items';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';

const iconButtonClassName = cn(
  buttonVariants({ variant: 'ghost', size: 'icon' }),
  'rounded-full text-ink-secondary',
);

export function TopNav({ viewer }: { viewer: ViewerProfile }) {
  const unread = viewer.unreadNotifications;

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-2 px-3 md:gap-4 md:px-5">
        <Link
          href="/"
          aria-label="Home"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:text-ink md:size-9"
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
                    'inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors',
                    current
                      ? 'text-ink'
                      : 'text-ink-secondary hover:bg-control hover:text-ink',
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="md:hidden">
          <MobileNavMenu />
        </div>

        <div className="ml-auto flex items-center gap-2 md:gap-1">
          <span className="hidden text-sm text-ink-secondary tabular-nums lg:inline">
            {viewer.clockDisplay}
          </span>
          <Link
            href={CREATE_EVENT_HREF}
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'sm' }),
              'hidden text-sm font-medium text-ink-secondary md:inline-flex',
            )}
          >
            Create Event
          </Link>
          <button type="button" aria-label="Search" className={iconButtonClassName}>
            <Search className="size-[18px]" aria-hidden />
          </button>
          <button
            type="button"
            aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
            className={cn(iconButtonClassName, 'relative')}
          >
            <Bell className="size-[18px]" aria-hidden />
            {unread > 0 ? (
              <span className="absolute top-2 right-2 size-2 rounded-full bg-accent-event ring-2 ring-canvas" />
            ) : null}
          </button>
          <span className="inline-flex size-11 items-center justify-center md:size-9">
            <Image
              src={viewer.avatarUrl}
              alt={viewer.name}
              width={32}
              height={32}
              className="size-8 rounded-full object-cover ring-1 ring-black/5"
            />
          </span>
        </div>
      </div>
    </header>
  );
}
