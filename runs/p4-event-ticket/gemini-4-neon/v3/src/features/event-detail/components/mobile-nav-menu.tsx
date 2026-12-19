'use client';

import {
  CalendarDays,
  Compass,
  Menu,
  Plus,
  Ticket,
  X,
} from 'lucide-react';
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
}

const NAV_ITEMS = [
  { label: 'Events', href: '/', active: true, icon: Ticket },
  { label: 'Calendars', href: '#calendars', active: false, icon: CalendarDays },
  { label: 'Discover', href: '#discover', active: false, icon: Compass },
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
            className="size-11 rounded-full text-[var(--text-primary)] md:hidden"
          />
        }
      >
        <Menu className="size-5" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),22rem)] p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <DialogTitle className="text-base font-semibold text-[var(--text-primary)]">
              Navigation
            </DialogTitle>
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
                className="size-11 rounded-full"
              />
            }
          >
            <X className="size-5" aria-hidden="true" />
          </DialogClose>
        </div>

        <nav aria-label="Mobile navigation" className="mt-4 flex flex-col gap-2">
          {NAV_ITEMS.map(({ label, href, active, icon: Icon }) => (
            <Link
              key={label}
              href={href}
              aria-current={active ? 'page' : undefined}
              onClick={() => setOpen(false)}
              className={cn(
                buttonVariants({ variant: active ? 'secondary' : 'ghost' }),
                'min-h-11 w-full justify-start gap-3 rounded-xl px-3.5 text-sm',
                active
                  ? 'bg-[var(--surface-control)] font-semibold text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)]',
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}

          <div className="my-2 border-t border-[var(--border-subtle)]" />

          <Link
            href="#create-event"
            onClick={() => setOpen(false)}
            className={cn(
              buttonVariants({ variant: 'default' }),
              'min-h-11 w-full justify-center gap-2 rounded-xl text-sm',
            )}
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>Create Event</span>
          </Link>
        </nav>
      </DialogContent>
    </Dialog>
  );
}
