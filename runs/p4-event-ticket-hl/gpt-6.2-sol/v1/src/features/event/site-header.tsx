import { Bell, CalendarDays, Compass, Gem, Search, Ticket } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { MobileMenu } from '@/features/event/mobile-menu';
import type { ViewerProfile } from '@/types/event';

const eventLinks = [
  { label: 'Events', href: '#event', icon: Ticket },
  { label: 'Calendars', href: '#schedule', icon: CalendarDays },
  { label: 'Discover', href: '#about', icon: Compass },
];

const accountLinks = [
  { label: 'Create Event', href: 'https://luma.com/create' },
  { label: 'Search', href: 'https://luma.com/discover', icon: Search },
  { label: 'Notifications', href: 'https://luma.com/notifications', icon: Bell },
];

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header className="relative z-10 flex h-[52px] items-center justify-between px-4 text-sm text-[var(--text-secondary)]">
      <Link href="/" aria-label="Event home" className="grid size-11 place-items-center rounded-md md:size-5">
        <Gem size={18} aria-hidden="true" />
      </Link>

      <nav
        aria-label="Event navigation"
        className="absolute left-[max(56px,calc(50%-464px))] hidden items-center gap-5 md:flex"
      >
        {eventLinks.map(({ label, href, icon: Icon }) => (
          <a key={label} href={href} className="inline-flex items-center gap-2 rounded-md hover:text-[var(--text-primary)]">
            <Icon size={16} aria-hidden="true" />
            {label}
          </a>
        ))}
      </nav>

      <div className="hidden items-center gap-4 md:flex">
        <span>{viewer.clockDisplay}</span>
        {accountLinks.map(({ label, href, icon: Icon }) => (
          <a
            key={label}
            href={href}
            aria-label={Icon ? label : undefined}
            className="relative rounded-md font-semibold hover:text-[var(--text-primary)]"
          >
            {Icon ? <Icon size={17} aria-hidden="true" /> : label}
            {label === 'Notifications' && viewer.unreadNotifications > 0 && (
              <span className="absolute -top-1 -right-1 size-2 rounded-full bg-red-700" />
            )}
          </a>
        ))}
        <Image src={viewer.avatarUrl} alt={viewer.name} width={24} height={24} className="rounded-full" />
      </div>

      <div className="flex items-center gap-2 md:hidden">
        <Image src={viewer.avatarUrl} alt={viewer.name} width={24} height={24} className="rounded-full" />
        <MobileMenu links={[...eventLinks, ...accountLinks].map(({ label, href }) => ({ label, href }))} />
      </div>
    </header>
  );
}
