import { Bell, CalendarDays, Compass, Layers, Menu, Search } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ViewerProfile } from '@/types/event';

const destinations = [
  { label: 'Events', href: '/', Icon: CalendarDays },
  { label: 'Calendars', href: '/calendars', Icon: Layers },
  { label: 'Discover', href: '/discover', Icon: Compass },
];

const control = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl transition-colors hover:bg-black/5 hover:text-(--text-primary) active:bg-black/10 md:min-h-9 md:min-w-9';

export function Navigation({ viewer }: { viewer: ViewerProfile }) {
  const links = destinations.map(({ label, href, Icon }) => (
    <Link
      key={href}
      href={href}
      prefetch={false}
      aria-current={href === '/' ? 'page' : undefined}
      className={`${control} gap-2 px-3 aria-current:text-(--text-primary) max-md:w-full max-md:justify-start`}
    >
      <Icon size={17} /> {label}
    </Link>
  ));

  return (
    <header className="flex h-16 items-center justify-between gap-2 px-4 text-sm font-medium text-(--text-secondary) md:px-6">
      <nav aria-label="Main" className="flex items-center gap-2">
        <Link href="/" aria-label="Home" className={`${control} text-(--text-primary)`}>
          <svg width="28" height="28" viewBox="0 0 28 28" fill="currentColor" aria-hidden="true">
            <path d="M14 0C16 10 18 12 28 14C18 16 16 18 14 28C12 18 10 16 0 14C10 12 12 10 14 0Z" />
          </svg>
        </Link>
        <div className="hidden md:flex">{links}</div>
        <button type="button" popoverTarget="navigation" aria-label="Menu" className={`${control} md:hidden`}>
          <Menu size={21} />
        </button>
        <div id="navigation" popover="auto" className="top-15 left-4 m-0 w-48 space-y-2 rounded-2xl border border-(--border-subtle) bg-white p-2 text-(--text-secondary) shadow-lg md:hidden">
          {links}
          <Link href="/create" prefetch={false} className={`${control} w-full justify-start px-3`}>Create Event</Link>
        </div>
      </nav>

      <div className="flex items-center gap-2 md:gap-1">
        <span className="mr-3 hidden tabular-nums lg:inline">{viewer.clockDisplay}</span>
        <Link href="/create" prefetch={false} className={`${control} px-3 max-md:hidden`}>Create Event</Link>
        <button type="button" aria-label="Search" className={control}><Search size={19} /></button>
        <button type="button" aria-label="Notifications" className={control}><Bell size={19} /></button>
        <Image src={viewer.avatarUrl} alt={viewer.name} width={32} height={32} className="ml-2 rounded-full" />
      </div>
    </header>
  );
}
