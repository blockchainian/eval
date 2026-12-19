'use client';

import { CalendarDays, Compass, Menu, Plus, Ticket, X } from 'lucide-react';
import Link from 'next/link';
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
  { label: 'Events', href: '/', icon: Ticket, active: true },
  { label: 'Calendars', href: '#calendars', icon: CalendarDays, active: false },
  { label: 'Discover', href: '#discover', icon: Compass, active: false },
] as const;

export function MobileNavMenu({
  clockDisplay,
  viewerName,
}: MobileNavMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="size-11 rounded-full text-[var(--text-secondary)] hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] md:hidden"
            aria-label="Open navigation menu"
          />
        }
      >
        <Menu className="size-5" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),20rem)] p-5">
        <div className="flex items-center justify-between gap-3">
          <DialogTitle className="text-base font-semibold text-[var(--text-primary)]">
            Navigation
          </DialogTitle>
          <DialogClose
            render={
              <Button
                variant="ghost"
                size="icon"
                className="size-11 rounded-full text-[var(--text-secondary)]"
                aria-label="Close navigation menu"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <DialogDescription className="mt-1 text-xs text-[var(--text-secondary)] tabular-nums">
          Signed in as {viewerName} · {clockDisplay}
        </DialogDescription>

        <nav aria-label="Mobile navigation" className="mt-4 flex flex-col gap-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setOpen(false)}
                aria-current={item.active ? 'page' : undefined}
                className={cn(
                  buttonVariants({
                    variant: item.active ? 'secondary' : 'ghost',
                  }),
                  'min-h-11 justify-start rounded-xl px-3.5 text-sm',
                  item.active
                    ? 'bg-[var(--surface-control)] font-semibold text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)]',
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}

          <div className="my-1 border-t border-[var(--border-subtle)]" />

          <a
            href="#create-event"
            onClick={() => setOpen(false)}
            className={cn(
              buttonVariants({ variant: 'outline' }),
              'min-h-11 justify-start rounded-xl px-3.5 text-sm',
            )}
          >
            <Plus className="size-4" aria-hidden="true" />
            Create Event
          </a>
        </nav>
      </DialogContent>
    </Dialog>
  );
}
