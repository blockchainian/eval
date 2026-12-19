'use client';

import {
  Bell,
  Calendar,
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

interface MobileNavMenuProps {
  clockDisplay: string;
  viewerName: string;
}

const NAV_ITEMS = [
  { label: 'Events', href: '#events', icon: Ticket },
  { label: 'Calendars', href: '#calendars', icon: Calendar },
  { label: 'Discover', href: '#discover', icon: Compass },
];

export function MobileNavMenu({
  clockDisplay,
  viewerName,
}: MobileNavMenuProps) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Open navigation menu"
            className="size-11 rounded-xl text-[var(--text-secondary)] md:hidden"
          />
        }
      >
        <Menu className="size-5" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),21rem)] rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <DialogTitle className="text-base font-semibold text-[var(--text-primary)]">
              Navigation
            </DialogTitle>
            <DialogDescription className="text-xs text-[var(--text-secondary)]">
              {viewerName} · {clockDisplay}
            </DialogDescription>
          </div>

          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close navigation menu"
                className="size-11 rounded-xl"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <nav aria-label="Mobile navigation" className="mt-4 flex flex-col gap-2">
          {NAV_ITEMS.map(({ label, href, icon: Icon }) => (
            <DialogClose
              key={label}
              render={
                <a
                  href={href}
                  className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-neutral-100"
                />
              }
            >
              <Icon className="size-4 text-[var(--text-secondary)]" aria-hidden="true" />
              {label}
            </DialogClose>
          ))}

          <div className="my-1 border-t border-[var(--border-subtle)]" />

          <DialogClose
            render={
              <a
                href="#create-event"
                className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-neutral-100"
              />
            }
          >
            <Plus className="size-4 text-[var(--text-secondary)]" aria-hidden="true" />
            Create Event
          </DialogClose>

          <DialogClose
            render={
              <a
                href="#search"
                className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-neutral-100"
              />
            }
          >
            <Search className="size-4" aria-hidden="true" />
            Search
          </DialogClose>

          <DialogClose
            render={
              <a
                href="#notifications"
                className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-neutral-100"
              />
            }
          >
            <Bell className="size-4" aria-hidden="true" />
            Notifications
          </DialogClose>
        </nav>
      </DialogContent>
    </Dialog>
  );
}
