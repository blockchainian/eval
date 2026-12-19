'use client';

import { useState } from 'react';
import { CalendarDays, Compass, Menu, Plus, Ticket, X } from 'lucide-react';
import Link from 'next/link';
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
  { label: 'Events', href: '/', icon: Ticket, active: true },
  { label: 'Calendars', href: '#calendars', icon: CalendarDays, active: false },
  { label: 'Discover', href: '#discover', icon: Compass, active: false },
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
            className="size-11 md:hidden"
          />
        }
      >
        <Menu className="size-5 text-[var(--text-primary)]" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),20rem)] p-4">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <div>
            <DialogTitle className="text-sm font-semibold">Navigation</DialogTitle>
            <DialogDescription className="mt-0.5 text-xs tabular-nums text-[var(--text-secondary)]">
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
                className="size-11"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <nav aria-label="Mobile navigation" className="mt-3 flex flex-col gap-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setOpen(false)}
                aria-current={item.active ? 'page' : undefined}
                className={
                  item.active
                    ? 'flex min-h-11 items-center gap-3 rounded-xl bg-[var(--surface-control)] px-3.5 text-sm font-medium text-[var(--text-primary)] transition-colors'
                    : 'flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)]'
                }
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="my-1 border-t border-[var(--border-subtle)]" />

          <a
            href="#create-event"
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-control)]"
          >
            <Plus className="size-4 shrink-0" aria-hidden="true" />
            <span>Create Event</span>
          </a>
        </nav>
      </DialogContent>
    </Dialog>
  );
}
