import { Bell, CalendarDays, Compass, Search, Sparkle, Ticket } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { MobileNavMenu } from '@/features/event/components/mobile-nav-menu';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';

const NAV_ITEMS = [
  { label: 'Events', href: '#events', icon: Ticket },
  { label: 'Calendars', href: '#calendars', icon: CalendarDays },
  { label: 'Discover', href: '#discover', icon: Compass },
];

const CREATE_EVENT = { label: 'Create Event', href: '#create-event' };

const iconLinkClass = cn(
  buttonVariants({ variant: 'ghost', size: 'icon-compact' }),
  'rounded-full text-ink-tertiary [&_svg]:size-5',
);

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header className="relative flex h-14 items-center gap-2 px-3 md:h-[52px] md:px-4">
      <Link href="/" aria-label="Home" className={cn(iconLinkClass, 'hover:text-ink')}>
        <Sparkle aria-hidden="true" fill="currentColor" strokeWidth={1.5} />
      </Link>

      <nav
        aria-label="Primary"
        className="hidden items-center gap-1 md:flex xl:absolute xl:left-1/2 xl:-translate-x-1/2 xl:w-[928px]"
      >
        {NAV_ITEMS.map(({ label, href, icon: Icon }) => (
          <a
            key={label}
            href={href}
            className="flex h-8 items-center gap-2 rounded-md px-2 text-[15px] font-medium text-ink-tertiary transition-colors hover:text-ink xl:first:-ml-2"
          >
            <Icon aria-hidden="true" className="size-[18px]" />
            {label}
          </a>
        ))}
      </nav>

      <div className="relative ml-auto flex items-center gap-2 md:gap-1">
        <span className="hidden text-sm text-ink-tertiary lg:inline">{viewer.clockDisplay}</span>
        <a
          href={CREATE_EVENT.href}
          className="hidden h-8 items-center rounded-md px-2 text-[15px] font-medium text-ink-secondary hover:text-ink md:flex"
        >
          {CREATE_EVENT.label}
        </a>
        <a href="#search" aria-label="Search" className={iconLinkClass}>
          <Search aria-hidden="true" />
        </a>
        <a
          href="#notifications"
          aria-label={`Notifications (${viewer.unreadNotifications} unread)`}
          className={iconLinkClass}
        >
          <Bell aria-hidden="true" />
        </a>
        <a
          href="#profile"
          aria-label={`${viewer.name} profile`}
          className="flex size-11 items-center justify-center rounded-full md:size-8"
        >
          <Image
            src={viewer.avatarUrl}
            alt=""
            width={28}
            height={28}
            className="size-7 rounded-full object-cover"
          />
        </a>
        <MobileNavMenu
          items={[...NAV_ITEMS.map(({ label, href }) => ({ label, href })), CREATE_EVENT]}
        />
      </div>
    </header>
  );
}
