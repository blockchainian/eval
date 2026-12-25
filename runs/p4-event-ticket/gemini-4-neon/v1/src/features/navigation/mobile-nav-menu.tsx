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
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { cn } from '@/utils/cn';

export interface MobileNavMenuProps {
  clockDisplay: string;
}

const MOBILE_NAV_ITEMS = [
  {
    label: 'Events',
    href: '/',
    icon: Ticket,
    isActive: true,
  },
  {
    label: 'Calendars',
    href: '#calendars',
    icon: CalendarDays,
    isActive: false,
  },
  {
    label: 'Discover',
    href: '#discover',
    icon: Compass,
    isActive: false,
  },
] as const;

export function MobileNavMenu({ clockDisplay }: MobileNavMenuProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <Dialog open={isMenuOpen} onOpenChange={setIsMenuOpen}>
      <DialogTrigger
        aria-label="Open navigation menu"
        className={cn(
          buttonVariants({ variant: 'ghost', size: 'icon' }),
          'min-h-11 min-w-11 text-[var(--text-primary)] md:hidden',
        )}
      >
        <Menu className="size-5" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),22rem)] p-4">
        <div className="flex items-center justify-between gap-2 pb-3">
          <div>
            <DialogTitle>Navigation</DialogTitle>
            <DialogDescription className="tabular-nums text-xs text-[var(--text-secondary)]">
              {clockDisplay}
            </DialogDescription>
          </div>

          <DialogClose
            aria-label="Close navigation menu"
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'icon' }),
              'min-h-11 min-w-11 text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
            )}
          >
            <X className="size-5" aria-hidden="true" />
          </DialogClose>
        </div>

        <nav
          aria-label="Mobile navigation"
          className="flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-3"
        >
          {MOBILE_NAV_ITEMS.map((navItem) => {
            const NavIcon = navItem.icon;

            return (
              <Link
                key={navItem.label}
                href={navItem.href}
                aria-current={navItem.isActive ? 'page' : undefined}
                onClick={() => setIsMenuOpen(false)}
                className={cn(
                  'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none',
                  navItem.isActive
                    ? 'bg-[var(--surface-control)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--surface-control)]/70 hover:text-[var(--text-primary)]',
                )}
              >
                <NavIcon className="size-4 shrink-0" aria-hidden="true" />
                <span>{navItem.label}</span>
              </Link>
            );
          })}

          <Link
            href="#create-event"
            onClick={() => setIsMenuOpen(false)}
            className={cn(
              buttonVariants({ variant: 'secondary' }),
              'mt-1 min-h-11 w-full justify-start gap-3 px-3 text-[var(--text-primary)]',
            )}
          >
            <Plus className="size-4 shrink-0" aria-hidden="true" />
            <span>Create Event</span>
          </Link>
        </nav>
      </DialogContent>
    </Dialog>
  );
}
