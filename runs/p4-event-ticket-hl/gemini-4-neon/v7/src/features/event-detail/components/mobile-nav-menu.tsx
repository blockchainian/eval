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

interface MobileNavMenuProps {
  clockDisplay: string;
}

const NAV_ITEMS = [
  { label: 'Events', href: '#events', icon: Ticket },
  { label: 'Calendars', href: '#calendars', icon: Calendar },
  { label: 'Discover', href: '#discover', icon: Compass },
] as const;

export function MobileNavMenu({ clockDisplay }: MobileNavMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Open navigation menu"
            aria-expanded={open}
            className="size-11 rounded-lg text-[var(--text-primary)] md:hidden"
          >
            <Menu className="size-5" aria-hidden="true" />
          </Button>
        }
      />

      <DialogContent className="w-[min(calc(100vw-2rem),22rem)] p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <DialogTitle>Navigation</DialogTitle>
            <DialogDescription className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {clockDisplay}
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close navigation menu"
                className="size-11 rounded-lg"
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            }
          />
        </div>

        <nav aria-label="Mobile navigation" className="mt-4 flex flex-col gap-2">
          {NAV_ITEMS.map(({ label, href, icon: Icon }) => (
            <a
              key={label}
              href={href}
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-control)]"
            >
              <Icon className="size-4 text-[var(--text-secondary)]" aria-hidden="true" />
              <span>{label}</span>
            </a>
          ))}
        </nav>

        <div className="mt-4 flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-4">
          <a
            href="#create-event"
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-3 rounded-lg bg-[var(--surface-control)] px-3 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-control-hover)]"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>Create Event</span>
          </a>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpen(false)}
              className="min-h-11 flex-1"
            >
              <Search className="size-4" aria-hidden="true" />
              <span>Search</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpen(false)}
              className="min-h-11 flex-1"
            >
              <Bell className="size-4" aria-hidden="true" />
              <span>Notifications</span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
