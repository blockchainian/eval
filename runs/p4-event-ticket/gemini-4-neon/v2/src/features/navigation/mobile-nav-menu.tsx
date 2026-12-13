'use client';

import Link from 'next/link';
import { Calendar, Compass, Menu, Plus, Ticket, X } from 'lucide-react';
import { useState } from 'react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/utils/cn';

interface MobileNavMenuProps {
  clockDisplay: string;
}

export function MobileNavMenu({ clockDisplay }: MobileNavMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        aria-label="Open navigation menu"
        className={cn(
          buttonVariants({ variant: 'ghost', size: 'icon' }),
          'size-11 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] md:hidden',
        )}
      >
        <Menu className="size-5" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),22rem)] p-4">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <DialogTitle className="text-sm font-semibold text-[var(--text-primary)]">
            Navigation
          </DialogTitle>
          <DialogClose
            aria-label="Close navigation menu"
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'icon' }),
              'size-11 rounded-xl text-[var(--text-secondary)]',
            )}
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <nav aria-label="Mobile navigation" className="mt-3 flex flex-col gap-2">
          <Link
            href="/"
            aria-current="page"
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-3 rounded-xl bg-[var(--surface-control)] px-3.5 text-sm font-medium text-[var(--text-primary)] transition-colors"
          >
            <Ticket className="size-4 text-[var(--text-primary)]" aria-hidden="true" />
            <span>Events</span>
          </Link>

          <Link
            href="#calendars"
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)]"
          >
            <Calendar className="size-4" aria-hidden="true" />
            <span>Calendars</span>
          </Link>

          <Link
            href="#discover"
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)]"
          >
            <Compass className="size-4" aria-hidden="true" />
            <span>Discover</span>
          </Link>

          <div className="my-1 border-t border-[var(--border-subtle)]" />

          <Link
            href="#create-event"
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-control)]"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>Create Event</span>
          </Link>

          <p className="px-3.5 pt-1 text-xs text-[var(--text-secondary)] tabular-nums">
            {clockDisplay}
          </p>
        </nav>
      </DialogContent>
    </Dialog>
  );
}
