import { Bell, Search } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Button, buttonVariants } from '@/components/ui/button';
import { BrandStar } from '@/features/navigation/components/brand-star';
import { MobileMenu } from '@/features/navigation/components/mobile-menu';
import { CREATE_EVENT_HREF, NAVIGATION_LINKS } from '@/features/navigation/navigation-links';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  const notificationsLabel =
    viewer.unreadNotifications > 0
      ? `Notifications (${viewer.unreadNotifications} unread)`
      : 'Notifications';

  return (
    <header className="flex h-14 items-center justify-between gap-2 px-4">
      <div className="flex items-center gap-3 lg:gap-5">
        <Link
          href="/"
          aria-label="Home"
          className="flex size-9 items-center justify-center rounded-lg text-secondary transition-colors hover:text-primary max-md:size-11"
        >
          <BrandStar className="size-5" />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {NAVIGATION_LINKS.map(({ label, href, icon: Icon, isActive }) => (
            <Link
              key={label}
              href={href}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                buttonVariants({ variant: 'ghost' }),
                'px-2.5',
                isActive ? 'text-primary' : 'text-secondary',
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="flex items-center gap-2 md:gap-1">
        <span className="hidden px-2 text-sm text-secondary tabular-nums md:inline">
          {viewer.clockDisplay}
        </span>
        <Link
          href={CREATE_EVENT_HREF}
          className={cn(buttonVariants({ variant: 'ghost' }), 'text-primary max-md:hidden')}
        >
          Create Event
        </Link>

        <Button variant="ghost" size="icon" aria-label="Search">
          <Search className="size-4" aria-hidden="true" />
        </Button>
        <Button variant="ghost" size="icon" aria-label={notificationsLabel} className="relative">
          <Bell className="size-4" aria-hidden="true" />
          {viewer.unreadNotifications > 0 && (
            <span className="absolute top-2 right-2 size-2 rounded-full bg-red-600" />
          )}
        </Button>

        <Image
          src={viewer.avatarUrl}
          alt={viewer.name}
          width={32}
          height={32}
          className="mx-1 size-8 rounded-full object-cover"
        />

        <MobileMenu clockDisplay={viewer.clockDisplay} />
      </div>
    </header>
  );
}
