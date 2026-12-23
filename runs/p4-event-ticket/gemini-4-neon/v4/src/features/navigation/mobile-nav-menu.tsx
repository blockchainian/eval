'use client';

import { Calendar, Compass, Menu, Plus, Ticket, X } from 'lucide-react';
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
            className="min-h-11 min-w-11 rounded-full text-[var(--text-secondary)] hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] md:hidden"
          />
        }
      >
        <Menu className="size-5" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),22rem)] p-4">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div>
            <DialogTitle className="text-sm font-semibold text-[var(--text-primary)]">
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
                className="min-h-11 min-w-11 rounded-full text-[var(--text-secondary)]"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <nav aria-label="Mobile navigation" className="mt-3 flex flex-col gap-2">
          <Link
            href="/"
            aria-current="page"
            onClick={() => {
              setOpen(false);
            }}
            className={cn(
              buttonVariants({ variant: 'secondary' }),
              'min-h-11 w-full justify-start gap-2.5 rounded-xl bg-[var(--surface-control)] px-3.5 text-sm font-medium text-[var(--text-primary)]',
            )}
          >
            <Ticket className="size-4" aria-hidden="true" />
            Events
          </Link>

          <a
            href="#calendars"
            onClick={() => {
              setOpen(false);
            }}
            className={cn(
              buttonVariants({ variant: 'ghost' }),
              'min-h-11 w-full justify-start gap-2.5 rounded-xl px-3.5 text-sm font-medium text-[var(--text-secondary)]',
            )}
          >
            <Calendar className="size-4" aria-hidden="true" />
            Calendars
          </a>

          <a
            href="#discover"
            onClick={() => {
              setOpen(false);
            }}
            className={cn(
              buttonVariants({ variant: 'ghost' }),
              'min-h-11 w-full justify-start gap-2.5 rounded-xl px-3.5 text-sm font-medium text-[var(--text-secondary)]',
            )}
          >
            <Compass className="size-4" aria-hidden="true" />
            Discover
          </a>

          <div className="mt-1 border-t border-[var(--border-subtle)] pt-3">
            <a
              href="#create-event"
              onClick={() => {
                setOpen(false);
              }}
              className={cn(
                buttonVariants({ variant: 'default' }),
                'min-h-11 w-full justify-center gap-2 rounded-xl text-sm font-medium',
              )}
            >
              <Plus className="size-4" aria-hidden="true" />
              Create Event
            </a>
          </div>
        </nav>
      </DialogContent>
    </Dialog>
  );
}
