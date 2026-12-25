'use client';

import { Bell, Menu, Search } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

export function HeaderTools({ eventTitle, clockDisplay, unreadNotifications }: {
  eventTitle: string;
  clockDisplay: string;
  unreadNotifications: number;
}) {
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const matchesEvent = eventTitle.toLowerCase().includes(query.trim().toLowerCase());

  return (
    <>
      <Dialog open={searchOpen} onOpenChange={(open) => {
        setSearchOpen(open);
        if (!open) {
          setQuery('');
        }
      }}>
        <DialogTrigger aria-label="Search" render={<Button variant="ghost" size="icon" className="size-11 md:size-9" />}>
          <Search size={19} aria-hidden="true" />
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>Search</DialogTitle>
          <input
            aria-label="Search events"
            type="search"
            placeholder="Search events"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="mt-4 min-h-11 w-full rounded-lg border border-neutral-300 px-3 text-sm"
          />
          {matchesEvent ? (
            <a href="#event" onClick={() => setSearchOpen(false)} className="mt-2 flex min-h-11 items-center rounded-lg px-3 text-sm hover:bg-neutral-100">
              {eventTitle}
            </a>
          ) : <p role="status" className="mt-3 px-3 text-sm text-(--text-secondary)">No matching events.</p>}
        </DialogContent>
      </Dialog>

      <Dialog>
        <DialogTrigger aria-label="Notifications" render={<Button variant="ghost" size="icon" className="size-11 md:size-9" />}>
          <Bell size={19} aria-hidden="true" />
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>Notifications</DialogTitle>
          <DialogDescription className="mt-2 tabular-nums">
            {unreadNotifications} unread {unreadNotifications === 1 ? 'notification' : 'notifications'}
          </DialogDescription>
        </DialogContent>
      </Dialog>

      <Dialog open={navigationOpen} onOpenChange={setNavigationOpen}>
        <DialogTrigger aria-label="Open navigation menu" render={<Button variant="ghost" size="icon" className="size-11 md:hidden" />}>
          <Menu size={21} aria-hidden="true" />
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>Menu</DialogTitle>
          <DialogDescription className="mt-2 tabular-nums">{clockDisplay}</DialogDescription>
          <nav aria-label="Mobile navigation" className="mt-4 grid gap-2 text-sm font-medium">
            <Link href="/" aria-current="page" onClick={() => setNavigationOpen(false)} className={navigationLinkClass}>Events</Link>
            <a href="/api/calendar" onClick={() => setNavigationOpen(false)} className={navigationLinkClass}>Calendars</a>
            <a href="#about" onClick={() => setNavigationOpen(false)} className={navigationLinkClass}>Discover</a>
            <a href="https://luma.com/create" className={navigationLinkClass}>Create Event</a>
          </nav>
        </DialogContent>
      </Dialog>
    </>
  );
}

const navigationLinkClass = 'flex min-h-11 items-center rounded-lg px-3 transition-colors hover:bg-neutral-100';
