import Image from 'next/image';
import Link from 'next/link';
import { Bell, CalendarDays, Compass, Layers, Menu, X } from 'lucide-react';
import { EventSearch } from './event-search';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { ViewerProfile } from '@/types/event';

const links = [
  { name: 'Events', href: '/', icon: CalendarDays },
  { name: 'Calendars', href: 'https://lu.ma/calendars', icon: Layers },
  { name: 'Discover', href: 'https://lu.ma/discover', icon: Compass },
];

export function Navigation({ viewer, eventTitle }: { viewer: ViewerProfile; eventTitle: string }) {
  const items = links.map(({ name, href, icon: Icon }) => (
    <a key={name} href={href} aria-current={href === '/' ? 'page' : undefined}
      className="flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-black/5 aria-[current]:text-black">
      <Icon size={17} />{name}
    </a>
  ));
  const create = <a href="https://lu.ma/create" className="flex items-center px-2 hover:text-black">Create Event</a>;
  const iconLink = 'grid size-11 place-items-center rounded-full hover:bg-black/5 md:size-9';

  return (
    <header className="flex h-16 items-center gap-2 px-3 text-sm whitespace-nowrap font-medium text-(--text-secondary) md:max-lg:gap-1 lg:px-6">
      <Link href="/" aria-label="Home" className="grid place-items-center text-black md:mr-3">
        <svg width="28" height="28" viewBox="0 0 28 28" fill="currentColor" aria-hidden>
          <path d="M14 0Q16 12 28 14Q16 16 14 28Q12 16 0 14Q12 12 14 0" />
        </svg>
      </Link>
      <nav className="hidden gap-2 md:flex">{items}</nav>
      <div className="ml-auto hidden items-center gap-4 md:flex">
        <span className="text-[13px] font-normal">{viewer.clockDisplay}</span>
        {create}
      </div>
      <EventSearch title={eventTitle} className={iconLink + ' max-md:ml-auto'} />
      <Dialog>
        <DialogTrigger aria-label="Notifications" className={iconLink}><Bell size={19} /></DialogTrigger>
        <DialogContent>
          <div className="flex items-center justify-between">
            <DialogTitle>Notifications</DialogTitle>
            <DialogClose aria-label="Close notifications" className="grid place-items-center"><X size={18} /></DialogClose>
          </div>
          <p className="mt-3 text-sm">{viewer.unreadNotifications} unread</p>
        </DialogContent>
      </Dialog>
      <Image src={viewer.avatarUrl} alt={viewer.name} width={32} height={32} className="rounded-full" />
      <Dialog>
        <DialogTrigger aria-label="Menu" className="grid place-items-center md:hidden"><Menu size={21} /></DialogTrigger>
        <DialogContent>
          <div className="flex items-center justify-between">
            <DialogTitle>Menu</DialogTitle>
            <DialogClose aria-label="Close menu" className="grid place-items-center"><X size={18} /></DialogClose>
          </div>
          <nav className="mt-2 grid gap-2 text-sm font-medium">{items}{create}</nav>
          <p className="mt-3 px-2 text-sm text-(--text-secondary)">{viewer.clockDisplay}</p>
        </DialogContent>
      </Dialog>
    </header>
  );
}
