import Image from 'next/image';
import { Bell, CalendarDays, Compass, Menu, Search, Ticket } from 'lucide-react';
import type { ViewerProfile } from '@/types/event';

const links = [
  { label: 'Events', Icon: Ticket, href: '/' },
  { label: 'Calendars', Icon: CalendarDays, href: 'https://lu.ma/calendars' },
  { label: 'Discover', Icon: Compass, href: 'https://lu.ma/discover' },
];

export function Navigation({ viewer }: { viewer: ViewerProfile }) {
  const destinations = links.map(({ label, Icon, href }) => (
    <a key={label} href={href} className="flex min-h-11 items-center gap-2 hover:text-black">
      <Icon size={16} />{label}
    </a>
  ));

  return (
    <header className="relative flex h-[52px] items-center justify-between px-4 text-sm font-medium text-[#666b70]">
      <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" className="text-[#a3a6a7]" aria-hidden>
        <path d="M10 0Q11 9 20 10Q11 11 10 20Q9 11 0 10Q9 9 10 0" />
      </svg>

      <nav className="absolute left-[max(4rem,calc(50%-464px))] hidden gap-5 md:flex">{destinations}</nav>
      <button popoverTarget="navigation" aria-label="Menu" className="absolute left-12 flex size-11 items-center justify-center md:hidden">
        <Menu size={20} />
      </button>
      <nav id="navigation" popover="auto" className="fixed top-12 left-12 m-0 gap-2 rounded-xl bg-white p-4 shadow-lg open:grid md:open:hidden">
        {destinations}
      </nav>

      <div className="flex items-center gap-4">
        <span className="hidden font-normal md:block">{viewer.clockDisplay}</span>
        <a className="flex min-h-11 items-center" href="https://lu.ma/create">Create Event</a>
        <Search size={16} aria-hidden />
        <Bell size={16} aria-label={viewer.unreadNotifications + ' notifications'} />
        <Image unoptimized className="rounded-full" src={viewer.avatarUrl} alt={viewer.name} width={24} height={24} />
      </div>
    </header>
  );
}
