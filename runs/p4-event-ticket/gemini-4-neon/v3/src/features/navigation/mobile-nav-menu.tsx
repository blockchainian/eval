'use client';

import { Bell, Calendar, Compass, Menu, Plus, Search, Ticket, X } from 'lucide-react';
import Link from 'next/link';
import { useId, useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/utils/cn';

interface NavUtilityControlsProps {
  clockDisplay: string;
  unreadNotifications: number;
}

const NAV_ITEMS = [
  { label: 'Events', href: '/', icon: Ticket, active: true },
  { label: 'Calendars', href: '#calendars', icon: Calendar, active: false },
  { label: 'Discover', href: '#discover', icon: Compass, active: false },
] as const;

export function NavUtilityControls({
  clockDisplay,
  unreadNotifications,
}: NavUtilityControlsProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputId = useId();

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Search"
        className="min-h-11 min-w-11 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] md:min-h-9 md:min-w-9"
        onClick={() => setSearchOpen(true)}
      >
        <Search className="size-4" aria-hidden="true" />
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Notifications"
        className="relative min-h-11 min-w-11 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] md:min-h-9 md:min-w-9"
        onClick={() => setNotificationsOpen(true)}
      >
        <Bell className="size-4" aria-hidden="true" />
        {unreadNotifications > 0 ? (
          <span
            aria-hidden="true"
            className="absolute top-2.5 right-2.5 size-2 rounded-full bg-[var(--accent-event)]"
          />
        ) : null}
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Open navigation menu"
        aria-expanded={menuOpen}
        className="min-h-11 min-w-11 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] md:hidden"
        onClick={() => setMenuOpen(true)}
      >
        <Menu className="size-5" aria-hidden="true" />
      </Button>

      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent className="w-[min(calc(100vw-2rem),22rem)] p-5">
          <div className="flex items-center justify-between gap-2">
            <DialogTitle>Navigation</DialogTitle>
            <DialogClose
              aria-label="Close navigation menu"
              className={cn(
                buttonVariants({ variant: 'ghost', size: 'icon' }),
                'min-h-11 min-w-11 rounded-full',
              )}
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>
          <DialogDescription className="mt-1 tabular-nums text-xs text-[var(--text-secondary)]">
            {clockDisplay}
          </DialogDescription>

          <nav aria-label="Mobile navigation" className="mt-4">
            <ul className="flex flex-col gap-2">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      aria-current={item.active ? 'page' : undefined}
                      onClick={() => setMenuOpen(false)}
                      className={cn(
                        'flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors',
                        item.active
                          ? 'bg-[var(--surface-control)] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--surface-control)]/70 hover:text-[var(--text-primary)]',
                      )}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
            <Link
              href="#create-event"
              onClick={() => setMenuOpen(false)}
              className={cn(
                buttonVariants({ variant: 'secondary' }),
                'min-h-11 w-full justify-center rounded-xl',
              )}
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Create Event</span>
            </Link>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className="w-[min(calc(100vw-2rem),24rem)] p-5">
          <div className="flex items-center justify-between gap-2">
            <DialogTitle>Search Events</DialogTitle>
            <DialogClose
              aria-label="Close search"
              className={cn(
                buttonVariants({ variant: 'ghost', size: 'icon' }),
                'min-h-11 min-w-11 rounded-full md:min-h-8 md:min-w-8',
              )}
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>
          <DialogDescription className="mt-1">
            Find meetups, calendars, and communities.
          </DialogDescription>
          <div className="mt-4">
            <label htmlFor={searchInputId} className="sr-only">
              Search events
            </label>
            <input
              id={searchInputId}
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search Ruby SG November Meetup..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20"
            />
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={notificationsOpen} onOpenChange={setNotificationsOpen}>
        <DialogContent className="w-[min(calc(100vw-2rem),22rem)] p-5">
          <div className="flex items-center justify-between gap-2">
            <DialogTitle>Notifications</DialogTitle>
            <DialogClose
              aria-label="Close notifications"
              className={cn(
                buttonVariants({ variant: 'ghost', size: 'icon' }),
                'min-h-11 min-w-11 rounded-full md:min-h-8 md:min-w-8',
              )}
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>
          <DialogDescription className="mt-2">
            {unreadNotifications > 0
              ? `You have ${unreadNotifications} unread notifications.`
              : 'You are all caught up. No new notifications.'}
          </DialogDescription>
        </DialogContent>
      </Dialog>
    </>
  );
}
