import Image from 'next/image';
import { Bell, CalendarDays, Compass, Menu, Search, Ticket } from 'lucide-react';
import type { ViewerProfile } from '@/types/event';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

function Links() {
  return (
    <nav aria-label="Main">
      <a href="https://luma.com/home"><Ticket />Events</a>
      <a href="https://luma.com/calendars"><CalendarDays />Calendars</a>
      <a href="https://luma.com/discover"><Compass />Discover</a>
    </nav>
  );
}

export function Navigation({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header className="topbar">
      <a href="https://luma.com" aria-label="Luma" className="brand">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
          <path d="M10 0Q11 9 20 10Q11 11 10 20Q9 11 0 10Q9 9 10 0" />
        </svg>
      </a>
      <Links />
      <div className="account">
        <span>{viewer.clockDisplay}</span>
        <a href="https://luma.com/create">Create Event</a>
        <a href="https://luma.com/discover" aria-label="Search"><Search /></a>
        <a href="https://luma.com/notifications" aria-label={`Notifications, ${viewer.unreadNotifications} unread`}><Bell /></a>
        <a href="https://luma.com/settings"><Image src={viewer.avatarUrl} alt={viewer.name} width={24} height={24} /></a>
        <Dialog>
          <DialogTrigger className="menu" aria-label="Open menu"><Menu /></DialogTrigger>
          <DialogContent className="mobile-nav">
            <DialogTitle>Menu</DialogTitle>
            <Links />
          </DialogContent>
        </Dialog>
      </div>
    </header>
  );
}
