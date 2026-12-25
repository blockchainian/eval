import { Bell, Search } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { SparkleLogoIcon } from '@/components/icons/sparkle-logo-icon';
import { InfoDialog } from '@/components/ui/info-dialog';
import { MobileMenu } from '@/features/navigation/components/mobile-menu';
import { NAVIGATION_LINKS } from '@/features/navigation/navigation-links';
import type { ViewerProfile } from '@/types/event';

const ICON_BUTTON_CLASS =
  'flex size-8 cursor-pointer items-center justify-center rounded-lg text-[var(--text-tertiary)] hover:text-[var(--text-primary)] max-md:size-11';

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header className="relative flex h-[52px] items-center max-md:h-16">
      <Link
        href="/"
        aria-label="Home"
        className="absolute left-2.5 flex size-8 items-center justify-center text-[var(--text-tertiary)] hover:text-[var(--text-primary)] max-md:left-1.5 max-md:size-11"
      >
        <SparkleLogoIcon className="size-[18px]" />
      </Link>

      <nav
        aria-label="Primary"
        className="mx-auto flex w-full max-w-[928px] items-center gap-5 max-lg:pl-14 max-md:hidden"
      >
        {NAVIGATION_LINKS.map(({ label, href, icon: NavigationIcon }) => (
          <Link
            key={label}
            href={href}
            className="flex h-8 items-center gap-2 text-sm font-medium text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
          >
            <NavigationIcon aria-hidden="true" className="size-4" />
            {label}
          </Link>
        ))}
      </nav>

      <div className="absolute right-4 flex items-center max-md:right-1.5 max-md:gap-2">
        <span className="mr-[17px] text-sm text-[var(--text-tertiary)] max-md:hidden">
          {viewer.clockDisplay}
        </span>
        <InfoDialog
          title="Create Event"
          description="Creating events is not available here yet."
          triggerClassName="mr-2 h-8 cursor-pointer text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] max-md:hidden"
        >
          Create Event
        </InfoDialog>
        <InfoDialog
          title="Search"
          description="Search is not available here yet."
          triggerLabel="Search"
          triggerClassName={ICON_BUTTON_CLASS}
        >
          <Search aria-hidden="true" className="size-[18px]" />
        </InfoDialog>
        <InfoDialog
          title="Notifications"
          description={`Unread notifications: ${viewer.unreadNotifications}`}
          triggerLabel="Notifications"
          triggerClassName={ICON_BUTTON_CLASS}
        >
          <Bell aria-hidden="true" className="size-[18px]" />
        </InfoDialog>
        <Image
          src={viewer.avatarUrl}
          alt={viewer.name}
          width={24}
          height={24}
          className="ml-2 rounded-full max-md:ml-0"
        />
        <MobileMenu clockDisplay={viewer.clockDisplay} />
      </div>
    </header>
  );
}
