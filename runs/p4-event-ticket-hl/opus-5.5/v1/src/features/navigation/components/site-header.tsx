import { Bell, Search, Sparkle } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { MobileNavMenu } from '@/features/navigation/components/mobile-nav-menu';
import { NavIcon } from '@/features/navigation/components/nav-icon';
import { CREATE_EVENT_ITEM, NAV_ITEMS } from '@/features/navigation/nav-items';
import { cn } from '@/utils/cn';

export interface SiteHeaderProps {
  viewerName: string;
  viewerAvatarUrl: string;
  clockDisplay: string;
  unreadNotifications: number;
}

const ICON_BUTTON_CLASS_NAME = cn(
  buttonVariants({ variant: 'ghost', size: 'icon' }),
  'rounded-full text-ink-secondary md:size-8',
);

export function SiteHeader({
  viewerName,
  viewerAvatarUrl,
  clockDisplay,
  unreadNotifications,
}: SiteHeaderProps) {
  const notificationsLabel =
    unreadNotifications > 0 ? `Notifications (${unreadNotifications} unread)` : 'Notifications';

  return (
    <header className="relative flex h-14 items-center gap-2 px-3 md:h-[52px] md:px-4">
      <Link
        href="/"
        aria-label="Home"
        className="flex size-11 items-center justify-center rounded-lg text-ink-tertiary/70 md:-ml-2 outline-none focus-visible:ring-2 focus-visible:ring-ink/25 md:size-9"
      >
        <Sparkle aria-hidden className="size-[18px] fill-current" strokeWidth={1} />
      </Link>

      <div className="md:hidden">
        <MobileNavMenu />
      </div>

      <nav
        aria-label="Primary"
        className="hidden items-center gap-1 md:flex xl:absolute xl:left-[calc(50%-464px-0.5rem)]"
      >
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            aria-current={item.href === '/' ? 'page' : undefined}
            className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-[13.5px] font-medium text-ink-secondary transition-colors outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/25"
          >
            <NavIcon icon={item.icon} />
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-2 md:gap-1">
        <span className="hidden text-sm text-ink-tertiary tabular-nums lg:inline">
          {clockDisplay}
        </span>
        <Link
          href={CREATE_EVENT_ITEM.href}
          className="hidden h-9 items-center rounded-lg px-2 text-[13.5px] font-medium text-ink outline-none hover:bg-control focus-visible:ring-2 focus-visible:ring-ink/25 md:flex"
        >
          {CREATE_EVENT_ITEM.label}
        </Link>
        <button type="button" aria-label="Search" className={ICON_BUTTON_CLASS_NAME}>
          <Search aria-hidden className="size-[18px]" strokeWidth={1.75} />
        </button>
        <button type="button" aria-label={notificationsLabel} className={ICON_BUTTON_CLASS_NAME}>
          <Bell aria-hidden className="size-[18px]" strokeWidth={1.75} />
        </button>
        <button type="button" aria-label={`Account menu for ${viewerName}`} className={ICON_BUTTON_CLASS_NAME}>
          <Image
            src={viewerAvatarUrl}
            alt=""
            width={24}
            height={24}
            className="size-6 rounded-full object-cover"
          />
        </button>
      </div>
    </header>
  );
}
