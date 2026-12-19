import { Bell, Search, Sparkle } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { MobileMenu } from '@/features/navigation/mobile-menu';
import { CREATE_EVENT_HREF, SECONDARY_NAV_LINKS } from '@/features/navigation/nav-links';
import type { ViewerProfile } from '@/types/event';

const iconLinkClassName =
  'inline-flex size-11 items-center justify-center rounded-full text-[var(--icon-muted)] transition-colors hover:text-[var(--text-primary)] md:size-9';

interface SiteHeaderProps {
  viewer: Pick<ViewerProfile, 'name' | 'avatarUrl' | 'clockDisplay' | 'unreadNotifications'>;
}

export function SiteHeader({ viewer }: SiteHeaderProps) {
  const notificationsLabel =
    viewer.unreadNotifications > 0
      ? `Notifications, ${viewer.unreadNotifications} unread`
      : 'Notifications';

  return (
    <header className="relative z-10 flex h-[52px] items-center gap-2 px-2 md:h-[53px] md:px-4">
      <Link href="/" aria-label="Home" className={iconLinkClassName}>
        <Sparkle className="size-[18px] fill-current" aria-hidden />
      </Link>

      <nav
        aria-label="Primary"
        className="hidden md:ml-2 md:block xl:absolute xl:left-1/2 xl:ml-0 xl:w-[58rem] xl:-translate-x-1/2"
      >
        <ul className="flex items-center gap-2 xl:px-4">
          {SECONDARY_NAV_LINKS.map(({ label, href, icon: Icon }) => (
            <li key={label}>
              <a
                href={href}
                className="flex h-9 items-center gap-2 rounded-lg px-2 text-sm font-medium text-[var(--text-nav)] transition-colors hover:text-[var(--text-primary)] first:-ml-2"
              >
                <Icon className="size-[15px]" aria-hidden />
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="ml-auto flex items-center gap-2 md:gap-1">
        <p className="hidden pr-2 text-sm text-[var(--text-nav)] tabular-nums md:block">
          {viewer.clockDisplay}
        </p>
        <a
          href={CREATE_EVENT_HREF}
          className="hidden h-9 items-center rounded-lg px-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-control)] md:inline-flex"
        >
          Create Event
        </a>
        <a href="#search" aria-label="Search" className={iconLinkClassName}>
          <Search className="size-4" aria-hidden />
        </a>
        <a href="#notifications" aria-label={notificationsLabel} className={iconLinkClassName}>
          <Bell className="size-4" aria-hidden />
        </a>
        <Image
          src={viewer.avatarUrl}
          alt={viewer.name}
          width={24}
          height={24}
          className="mx-2.5 size-6 rounded-full md:mx-1.5"
        />
        <MobileMenu />
      </div>
    </header>
  );
}
