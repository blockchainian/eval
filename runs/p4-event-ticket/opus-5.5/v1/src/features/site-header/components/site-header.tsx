import { Bell, Search } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { BrandMark } from '@/features/site-header/components/brand-mark';
import { InfoPopover } from '@/features/site-header/components/info-popover';
import { MobileNav } from '@/features/site-header/components/mobile-nav';
import { createEventNote, navItems } from '@/features/site-header/components/nav-items';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';

const iconButtonClassName =
  'relative inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-ink-secondary transition-colors outline-none hover:bg-ink/5 hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/30 data-[popup-open]:bg-ink/5 data-[popup-open]:text-ink md:size-9';

const navLinkClassName =
  'inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ink/30';

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  const hasUnread = viewer.unreadNotifications > 0;

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/85 backdrop-blur-md supports-[backdrop-filter]:bg-canvas/75">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-2 px-2 sm:px-3 md:px-4 lg:px-5">
        <Link
          href="/"
          aria-label="Home"
          className="inline-flex size-11 items-center justify-center rounded-full text-ink/60 transition-colors outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/30 md:size-9"
        >
          <BrandMark className="size-5" />
        </Link>

        <nav aria-label="Primary" className="ml-2 hidden items-center gap-0.5 md:flex">
          {navItems.map((item) =>
            item.href ? (
              <Link
                key={item.label}
                href={item.href}
                aria-current="page"
                className={cn(navLinkClassName, 'text-ink hover:bg-ink/5')}
              >
                <item.icon aria-hidden className="size-4" />
                {item.label}
              </Link>
            ) : (
              <InfoPopover
                key={item.label}
                align="start"
                triggerClassName={cn(
                  navLinkClassName,
                  'text-ink-secondary hover:bg-ink/5 hover:text-ink data-[popup-open]:bg-ink/5 data-[popup-open]:text-ink',
                )}
                trigger={
                  <>
                    <item.icon aria-hidden className="size-4" />
                    {item.label}
                  </>
                }
                title={item.label}
                description={item.note ?? ''}
              />
            ),
          )}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <span className="mr-2 hidden text-sm text-ink-secondary tabular-nums lg:inline">
            {viewer.clockDisplay}
          </span>
          <InfoPopover
            triggerClassName={cn(
              navLinkClassName,
              'mr-1 hidden text-ink-secondary hover:bg-ink/5 hover:text-ink data-[popup-open]:bg-ink/5 data-[popup-open]:text-ink md:inline-flex',
            )}
            trigger="Create Event"
            title="Create Event"
            description={createEventNote}
          />
          <InfoPopover
            triggerLabel="Search"
            triggerClassName={iconButtonClassName}
            trigger={<Search aria-hidden className="size-[18px]" />}
            title="Search"
            description="Searching across events, calendars and people is coming soon."
          />
          <InfoPopover
            triggerLabel={hasUnread ? `Notifications, ${viewer.unreadNotifications} unread` : 'Notifications'}
            triggerClassName={iconButtonClassName}
            trigger={
              <>
                <Bell aria-hidden className="size-[18px]" />
                {hasUnread ? (
                  <span aria-hidden className="absolute top-2.5 right-2.5 size-2 rounded-full bg-event ring-2 ring-canvas md:top-1.5 md:right-1.5" />
                ) : null}
              </>
            }
            title="Notifications"
            description={
              hasUnread
                ? `You have ${viewer.unreadNotifications} unread notifications.`
                : "You're all caught up. Updates about your events will show up here."
            }
          />
          <MobileNav clockDisplay={viewer.clockDisplay} />
          <span className="inline-flex size-11 items-center justify-center md:ml-1 md:size-9">
            <Image
              src={viewer.avatarUrl}
              alt={viewer.name}
              width={32}
              height={32}
              className="size-8 rounded-full bg-control object-cover ring-1 ring-hairline md:size-7"
            />
          </span>
        </div>
      </div>
    </header>
  );
}
