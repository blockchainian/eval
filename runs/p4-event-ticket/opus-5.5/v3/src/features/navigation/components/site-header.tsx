import { Bell, Search } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { BrandMark } from '@/features/navigation/components/brand-mark';
import { MobileNavMenu } from '@/features/navigation/components/mobile-nav-menu';
import { CREATE_EVENT_HREF, NAV_ITEMS } from '@/features/navigation/nav-items';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';

const quietLinkClassName = cn(
  buttonVariants({ variant: 'ghost', size: 'sm' }),
  'h-8 gap-1.5 px-2.5 text-sm text-ink-secondary hover:bg-control hover:text-ink active:bg-control',
);

const iconButtonClassName = cn(
  buttonVariants({ variant: 'ghost', size: 'icon' }),
  'relative rounded-full text-ink-secondary hover:bg-control hover:text-ink active:bg-control max-md:size-11',
);

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  const hasUnread = viewer.unreadNotifications > 0;
  const notificationsLabel = hasUnread
    ? `Notifications, ${viewer.unreadNotifications} unread`
    : 'Notifications';

  return (
    <header className="w-full bg-canvas">
      <div className="mx-auto flex h-14 w-full max-w-[1000px] items-center gap-2 px-4 sm:px-6 md:gap-4">
        <Link
          href="/"
          aria-label="Home"
          className="-ml-1.5 inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-ink transition-colors outline-none hover:text-ink-secondary focus-visible:ring-2 focus-visible:ring-neutral-900/20 max-md:size-11"
        >
          <BrandMark />
        </Link>

        <nav aria-label="Main" className="hidden min-w-0 items-center gap-0.5 md:flex">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;

            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={item.current ? 'page' : undefined}
                className={cn(quietLinkClassName, item.current && 'text-ink')}
              >
                <Icon
                  aria-hidden="true"
                  className={cn('size-4', item.current ? 'text-ink-secondary' : 'text-ink-tertiary')}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2 md:gap-1">
          <span className="hidden pr-1 text-sm whitespace-nowrap text-ink-secondary tabular-nums md:inline">
            {viewer.clockDisplay}
          </span>

          <Link href={CREATE_EVENT_HREF} className={cn(quietLinkClassName, 'hidden md:inline-flex')}>
            Create Event
          </Link>

          <button type="button" aria-label="Search" className={iconButtonClassName}>
            <Search aria-hidden="true" className="size-4" />
          </button>

          <button type="button" aria-label={notificationsLabel} className={iconButtonClassName}>
            <Bell aria-hidden="true" className="size-4" />
            {hasUnread ? (
              <span
                aria-hidden="true"
                className="absolute top-2 right-2 size-2 rounded-full bg-accent-event ring-2 ring-canvas max-md:top-2.5 max-md:right-2.5"
              />
            ) : null}
          </button>

          <Image
            src={viewer.avatarUrl}
            alt={viewer.name}
            width={28}
            height={28}
            className="size-7 shrink-0 rounded-full border border-line object-cover md:ml-1"
          />

          <MobileNavMenu clockDisplay={viewer.clockDisplay} />
        </div>
      </div>
    </header>
  );
}
