import { Bell, Search, Sparkle } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { MobileNavMenu } from '@/features/site-header/components/mobile-nav-menu';
import { CREATE_EVENT_HREF, PRIMARY_NAV_ITEMS } from '@/features/site-header/nav-items';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';

const iconLinkClassName =
  'tap-target inline-flex items-center justify-center rounded-full text-ink-tertiary transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/20 outline-none';

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header className="grid h-14 grid-cols-[auto_1fr_auto] items-center gap-2 px-4 md:h-[52px] md:grid-cols-[minmax(3.5rem,1fr)_minmax(0,58rem)_minmax(3.5rem,1fr)] md:gap-0">
      <Link href="/" aria-label="Home" className={cn(iconLinkClassName, 'size-6 text-ink-tertiary/80')}>
        <Sparkle className="size-[18px] fill-current" aria-hidden />
      </Link>

      <nav aria-label="Primary" className="hidden md:col-start-2 md:row-start-1 md:flex md:items-center md:gap-5">
        {PRIMARY_NAV_ITEMS.map(({ label, href, icon: Icon }) => (
          <a
            key={href}
            href={href}
            className="flex items-center gap-2 rounded-md text-sm font-medium text-ink-tertiary transition-colors outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/20"
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </a>
        ))}
      </nav>

      <div className="col-start-3 row-start-1 flex items-center gap-2 justify-self-end md:col-span-2 md:col-start-2 md:gap-4">
        <span className="hidden text-sm text-ink-tertiary tabular-nums lg:inline">{viewer.clockDisplay}</span>
        <a
          href={CREATE_EVENT_HREF}
          className="hidden rounded-md text-sm font-medium text-ink-secondary transition-colors outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:inline"
        >
          Create Event
        </a>
        <a href="/discover" aria-label="Search events" className={cn(iconLinkClassName, 'md:size-6')}>
          <Search className="size-[18px]" aria-hidden />
        </a>
        <a href="/notifications" aria-label="Notifications" className={cn(iconLinkClassName, 'md:size-6')}>
          <Bell className="size-[18px]" aria-hidden />
        </a>
        <a href="/settings" aria-label={`Account: ${viewer.name}`} className={cn(iconLinkClassName, 'md:size-6')}>
          <Image
            src={viewer.avatarUrl}
            alt=""
            width={24}
            height={24}
            className="size-6 rounded-full ring-1 ring-black/5"
          />
        </a>
        <div className="md:hidden">
          <MobileNavMenu clockDisplay={viewer.clockDisplay} />
        </div>
      </div>
    </header>
  );
}
