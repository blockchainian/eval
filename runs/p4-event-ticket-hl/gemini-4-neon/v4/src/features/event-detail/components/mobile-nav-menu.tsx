'use client';

import { Calendar, Compass, Menu, Plus, Ticket, X } from 'lucide-react';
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
            className="min-h-11 min-w-11 rounded-lg text-[var(--text-secondary)] md:hidden"
          />
        }
      >
        <Menu className="size-5" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="top-4 right-4 left-4 w-auto max-w-none translate-x-0 translate-y-0 rounded-2xl p-4 sm:right-6 sm:left-6">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/[0.08]">
          <div>
            <DialogTitle className="text-[15px] font-semibold text-[var(--text-primary)]">
              Navigation
            </DialogTitle>
            <DialogDescription className="text-xs text-[var(--text-secondary)]">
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
                className="min-h-11 min-w-11"
              />
            }
          >
            <X className="size-5" aria-hidden="true" />
          </DialogClose>
        </div>

        <nav aria-label="Mobile" className="mt-3 flex flex-col gap-2">
          {NAV_ITEMS.map(({ label, href, icon: Icon }) => (
            <a
              key={label}
              href={href}
              onClick={() => setOpen(false)}
              className={cn(
                buttonVariants({ variant: 'ghost', size: 'lg' }),
                'min-h-11 w-full justify-start gap-3 px-3 text-[15px] font-medium text-[var(--text-primary)]',
              )}
            >
              <Icon className="size-4 text-[var(--text-secondary)]" aria-hidden="true" />
              {label}
            </a>
          ))}

          <a
            href="#create-event"
            onClick={() => setOpen(false)}
            className={cn(
              buttonVariants({ variant: 'secondary', size: 'lg' }),
              'mt-1 min-h-11 w-full justify-center gap-2 text-[14px] font-medium text-[var(--text-primary)]',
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
