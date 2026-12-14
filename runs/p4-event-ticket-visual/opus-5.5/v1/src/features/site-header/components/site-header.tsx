import { Bell, Search, Sparkle } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { MobileMenu } from '@/features/site-header/components/mobile-menu';
import { CREATE_EVENT_HREF, NAV_LINKS } from '@/features/site-header/nav-links';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';

interface SiteHeaderProps {
  viewer: Pick<ViewerProfile, 'name' | 'avatarUrl' | 'clockDisplay' | 'unreadNotifications'>;
}

const iconButtonClassName = cn(
  buttonVariants({ variant: 'ghost', size: 'icon' }),
  'size-8 rounded-full text-ink-tertiary hover:text-ink',
);

export function SiteHeader({ viewer }: SiteHeaderProps) {
  const notificationsLabel =
    viewer.unreadNotifications > 0
      ? `Notifications (${viewer.unreadNotifications} unread)`
      : 'Notifications';

  return (
    <header className="relative z-40 flex h-14 items-center gap-4 px-4 md:h-13">
      <Link
        href="/"
        aria-label="Home"
        className="-ml-2.5 flex size-11 items-center justify-center rounded-lg text-ink-tertiary outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:size-9"
      >
        <Sparkle aria-hidden className="size-5 fill-current" strokeWidth={1.5} />
      </Link>

      <nav
        aria-label="Primary"
        className="hidden md:flex xl:pointer-events-none xl:absolute xl:inset-x-0 xl:mx-auto xl:w-full xl:max-w-[928px]"
      >
        <ul className="flex items-center gap-1 xl:-ml-2 xl:pointer-events-auto">
          {NAV_LINKS.map(({ label, href, icon: Icon }) => (
            <li key={label}>
              <a
                href={href}
                className="flex h-9 items-center gap-2 rounded-lg px-2 text-[13.5px] font-medium text-ink-tertiary outline-none transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/20 motion-reduce:transition-none"
              >
                <Icon aria-hidden className="size-4" />
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="ml-auto flex items-center gap-3">
        <p className="hidden text-[13.5px] text-ink-tertiary tabular-nums lg:block">
          <span className="sr-only">Local time: </span>
          {viewer.clockDisplay}
        </p>
        <a
          href={CREATE_EVENT_HREF}
          className="hidden h-9 items-center rounded-lg px-1 text-[13.5px] font-medium text-ink-secondary outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:flex"
        >
          Create Event
        </a>
        <div className="hidden items-center gap-1 md:flex">
          <button type="button" aria-label="Search" className={iconButtonClassName}>
            <Search aria-hidden className="size-[18px]" />
          </button>
          <button type="button" aria-label={notificationsLabel} className={iconButtonClassName}>
            <Bell aria-hidden className="size-[18px]" />
          </button>
        </div>
        <Image
          src={viewer.avatarUrl}
          alt={viewer.name}
          width={28}
          height={28}
          className="size-7 rounded-full object-cover ring-1 ring-hairline"
        />
        <MobileMenu clockDisplay={viewer.clockDisplay} notificationsLabel={notificationsLabel} />
      </div>
    </header>
  );
}
