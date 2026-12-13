'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  CalendarDays,
  Compass,
  Menu,
  Plus,
  Search,
  Ticket,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { ViewerProfile } from '@/types/event';

interface TopNavbarActionsProps {
  viewer: Pick<ViewerProfile, 'name' | 'email' | 'clockDisplay' | 'unreadNotifications'>;
  eventTitle: string;
}

export function TopNavbarActions({ viewer, eventTitle }: TopNavbarActionsProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const matchesCurrentEvent =
    normalizedQuery.length === 0 ||
    eventTitle.toLowerCase().includes(normalizedQuery) ||
    'singapore'.includes(normalizedQuery) ||
    'rubysg'.includes(normalizedQuery);

  return (
    <div className="flex items-center gap-1 md:gap-1.5">
      <Dialog>
        <DialogTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="hidden text-[13px] font-medium text-[#5c6168] hover:text-[#131517] md:inline-flex"
            />
          }
        >
          Create Event
        </DialogTrigger>
        <DialogContent>
          <div className="flex items-start justify-between gap-3">
            <div>
              <DialogTitle>Create Event</DialogTitle>
              <DialogDescription className="mt-1">
                Host a meetup, workshop, or community gathering and issue QR check-in passes.
              </DialogDescription>
            </div>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Close create event dialog"
                  className="-mt-1 -mr-1.5"
                />
              }
            >
              <X className="size-4" />
            </DialogClose>
          </div>
          <div className="mt-4 rounded-xl border border-[rgba(19,21,23,0.08)] bg-[#f8f8fa] p-3.5 text-sm text-[#5c6168]">
            Signed in as <span className="font-medium text-[#131517]">{viewer.name}</span> ({viewer.email}). Event creation is available from your host workspace.
          </div>
          <div className="mt-4 flex justify-end">
            <DialogClose render={<Button type="button" variant="secondary" />}>
              Done
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog>
        <DialogTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Search events"
              className="text-[#5c6168] hover:text-[#131517]"
            />
          }
        >
          <Search className="size-[17px]" strokeWidth={1.85} />
        </DialogTrigger>
        <DialogContent>
          <div className="flex items-start justify-between gap-3">
            <DialogTitle>Search Events</DialogTitle>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Close search dialog"
                  className="-mt-1 -mr-1.5"
                />
              }
            >
              <X className="size-4" />
            </DialogClose>
          </div>
          <div className="mt-3">
            <label htmlFor="event-search-input" className="sr-only">
              Search events
            </label>
            <input
              id="event-search-input"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by title, community, or city..."
              className="h-11 w-full rounded-xl border border-[rgba(19,21,23,0.12)] bg-[#f8f8fa] px-3.5 text-sm text-[#131517] placeholder:text-[#878c94] outline-none transition-colors focus:border-[#131517]/35 focus:bg-white md:h-10"
            />
          </div>
          <div className="mt-3">
            {matchesCurrentEvent ? (
              <DialogClose
                render={
                  <Link
                    href="/"
                    className="flex items-center justify-between rounded-xl border border-[rgba(19,21,23,0.08)] bg-[#f8f8fa] px-3.5 py-3 text-left transition-colors hover:bg-[#eeedf1]"
                  />
                }
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#131517]">
                    {eventTitle}
                  </p>
                  <p className="text-xs text-[#5c6168]">RubySG Meetups · Singapore</p>
                </div>
                <span className="ml-3 shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-[#5c6168] ring-1 ring-[rgba(19,21,23,0.08)]">
                  Going
                </span>
              </DialogClose>
            ) : (
              <p className="rounded-xl border border-[rgba(19,21,23,0.08)] bg-[#f8f8fa] px-3.5 py-4 text-center text-sm text-[#5c6168]">
                No matching events found.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog>
        <DialogTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Notifications"
              className="relative text-[#5c6168] hover:text-[#131517]"
            />
          }
        >
          <Bell className="size-[17px]" strokeWidth={1.85} />
          {viewer.unreadNotifications > 0 ? (
            <span
              aria-hidden="true"
              className="absolute top-2 right-2 size-1.5 rounded-full bg-[#d9132d]"
            />
          ) : null}
        </DialogTrigger>
        <DialogContent>
          <div className="flex items-start justify-between gap-3">
            <div>
              <DialogTitle>Notifications</DialogTitle>
              <DialogDescription className="mt-1">
                {viewer.unreadNotifications > 0
                  ? `You have ${viewer.unreadNotifications} unread updates.`
                  : 'You are all caught up.'}
              </DialogDescription>
            </div>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Close notifications dialog"
                  className="-mt-1 -mr-1.5"
                />
              }
            >
              <X className="size-4" />
            </DialogClose>
          </div>
          <div className="mt-4 rounded-xl border border-[rgba(19,21,23,0.08)] bg-[#f8f8fa] px-3.5 py-3 text-sm text-[#5c6168]">
            Your registration for{' '}
            <span className="font-medium text-[#131517]">{eventTitle}</span> is
            confirmed. Reminders will follow your event preference.
          </div>
          <div className="mt-4 flex justify-end">
            <DialogClose render={<Button type="button" variant="secondary" />}>
              Close
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <DialogTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Open navigation menu"
              className="text-[#5c6168] hover:text-[#131517] md:hidden"
            />
          }
        >
          <Menu className="size-5" strokeWidth={1.85} />
        </DialogTrigger>
        <DialogContent className="w-[min(calc(100vw-2rem),22rem)] p-4">
          <div className="flex items-center justify-between border-b border-[rgba(19,21,23,0.08)] pb-3">
            <div>
              <DialogTitle className="text-sm">Navigation</DialogTitle>
              <p className="mt-0.5 text-xs text-[#878c94] tabular-nums">
                {viewer.clockDisplay}
              </p>
            </div>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Close navigation menu"
                />
              }
            >
              <X className="size-4" />
            </DialogClose>
          </div>
          <nav aria-label="Mobile navigation" className="mt-3 flex flex-col gap-1">
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-11 items-center gap-2.5 rounded-xl bg-[#f3f5f7] px-3 text-sm font-medium text-[#131517]"
            >
              <Ticket className="size-4 text-[#131517]" strokeWidth={1.85} />
              Events
            </Link>
            <a
              href="#presented-by"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-[#5c6168] transition-colors hover:bg-[#f3f5f7] hover:text-[#131517]"
            >
              <CalendarDays className="size-4" strokeWidth={1.85} />
              Calendars
            </a>
            <a
              href="#about-event"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-[#5c6168] transition-colors hover:bg-[#f3f5f7] hover:text-[#131517]"
            >
              <Compass className="size-4" strokeWidth={1.85} />
              Discover
            </a>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-1 flex min-h-11 items-center gap-2.5 rounded-xl border border-[rgba(19,21,23,0.08)] px-3 text-left text-sm font-medium text-[#131517] transition-colors hover:bg-[#f8f8fa]"
            >
              <Plus className="size-4" strokeWidth={1.85} />
              Create Event
            </button>
          </nav>
        </DialogContent>
      </Dialog>
    </div>
  );
}
