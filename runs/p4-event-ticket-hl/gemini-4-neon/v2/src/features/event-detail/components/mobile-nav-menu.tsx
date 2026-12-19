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
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { cn } from '@/utils/cn';

interface MobileNavMenuProps {
  clockDisplay: string;
  viewerName: string;
}

const NAV_ITEMS = [
  { label: 'Events', href: '#event-top', icon: Ticket },
  { label: 'Calendars', href: '#community', icon: Calendar },
  { label: 'Discover', href: '#about-event', icon: Compass },
] as const;

export function MobileNavMenu({ clockDisplay, viewerName }: MobileNavMenuProps) {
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
            className="size-11 rounded-lg text-[var(--text-secondary)] hover:bg-black/5 hover:text-[var(--text-primary)] md:hidden"
          />
        }
      >
        <Menu className="size-5" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),22rem)] rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <DialogTitle className="text-base font-semibold text-[var(--text-primary)]">
              Navigation
            </DialogTitle>
            <DialogDescription className="mt-0.5 text-xs text-[var(--text-secondary)]">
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
                className="size-11 rounded-lg"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <nav aria-label="Mobile navigation" className="mt-4 flex flex-col gap-2">
          {NAV_ITEMS.map(({ label, href, icon: Icon }) => (
            <a
              key={label}
              href={href}
              onClick={() => setOpen(false)}
              className={cn(
                buttonVariants({ variant: 'ghost' }),
                'min-h-11 justify-start gap-3 px-3 text-sm font-medium text-[var(--text-primary)]',
              )}
            >
              <Icon className="size-4 text-[var(--text-secondary)]" aria-hidden="true" />
              {label}
            </a>
          ))}
        </nav>

        <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
          <div className="flex flex-col gap-2">
            <a
              href="#event-top"
              onClick={() => setOpen(false)}
              className={cn(
                buttonVariants({ variant: 'secondary' }),
                'min-h-11 justify-start gap-2.5 px-3 text-sm font-medium text-[var(--text-primary)]',
              )}
            >
              <Plus className="size-4" aria-hidden="true" />
              Create Event
            </a>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOpen(false)}
                className="min-h-11 flex-1 justify-start gap-2.5 px-3 text-sm text-[var(--text-secondary)]"
              >
                <Search className="size-4" aria-hidden="true" />
                Search
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOpen(false)}
                className="min-h-11 flex-1 justify-start gap-2.5 px-3 text-sm text-[var(--text-secondary)]"
              >
                <Bell className="size-4" aria-hidden="true" />
                Notifications
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
