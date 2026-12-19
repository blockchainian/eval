'use client';

import { Bell, Search, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface NavUtilityControlsProps {
  unreadNotifications: number;
  eventTitle: string;
}

export function NavUtilityControls({
  unreadNotifications,
  eventTitle,
}: NavUtilityControlsProps) {
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <div className="flex items-center gap-2 md:gap-1">
      <Dialog>
        <DialogTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              className="size-11 rounded-full text-[var(--text-secondary)] hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] md:size-8"
              aria-label="Search events"
            />
          }
        >
          <Search className="size-4" aria-hidden="true" />
        </DialogTrigger>

        <DialogContent className="w-[min(calc(100vw-2rem),24rem)] p-5">
          <div className="flex items-center justify-between gap-2">
            <DialogTitle>Search Events</DialogTitle>
            <DialogClose
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-11 rounded-full md:size-8"
                  aria-label="Close search"
                />
              }
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>
          <DialogDescription className="mt-1 text-xs">
            Quickly jump to your registered events.
          </DialogDescription>
          <div className="mt-3">
            <label htmlFor="nav-event-search" className="sr-only">
              Search events
            </label>
            <input
              id="nav-event-search"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by event name..."
              className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)] focus:border-neutral-400 focus:bg-white md:h-10"
            />
          </div>
          <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 text-sm">
            {searchQuery.trim() === '' ||
            eventTitle.toLowerCase().includes(searchQuery.trim().toLowerCase()) ? (
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[var(--text-primary)]">
                  {eventTitle}
                </span>
                <span className="text-xs text-[var(--text-secondary)]">
                  Current
                </span>
              </div>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">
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
              variant="ghost"
              size="icon"
              className="relative size-11 rounded-full text-[var(--text-secondary)] hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] md:size-8"
              aria-label="Notifications"
            />
          }
        >
          <Bell className="size-4" aria-hidden="true" />
          {unreadNotifications > 0 ? (
            <span
              className="absolute top-2.5 right-2.5 size-2 rounded-full bg-[var(--accent-event)] md:top-1.5 md:right-1.5"
              aria-hidden="true"
            />
          ) : null}
        </DialogTrigger>

        <DialogContent className="w-[min(calc(100vw-2rem),22rem)] p-5">
          <div className="flex items-center justify-between gap-2">
            <DialogTitle>Notifications</DialogTitle>
            <DialogClose
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-11 rounded-full md:size-8"
                  aria-label="Close notifications"
                />
              }
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>
          <DialogDescription className="mt-2 text-sm text-[var(--text-secondary)]">
            {unreadNotifications > 0
              ? `You have ${unreadNotifications} unread notifications.`
              : 'You are all caught up. No new notifications.'}
          </DialogDescription>
        </DialogContent>
      </Dialog>
    </div>
  );
}
