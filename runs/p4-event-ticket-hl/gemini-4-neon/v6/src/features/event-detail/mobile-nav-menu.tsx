'use client';

import {
  Calendar,
  Compass,
  Menu,
  Plus,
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
            aria-label="Open navigation menu"
            aria-expanded={open}
            className="size-11 rounded-lg text-[#5c6168] hover:text-[#131517] md:hidden"
          />
        }
      >
        <Menu className="size-5" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),20rem)] p-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
          <div>
            <DialogTitle className="text-[15px] font-semibold text-[#131517]">
              Navigation
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5c6168]">
              {clockDisplay}
            </DialogDescription>
          </div>

          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                aria-label="Close navigation menu"
                className="size-11 rounded-lg text-[#5c6168]"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <nav aria-label="Mobile navigation" className="mt-3 flex flex-col gap-2">
          <a
            href="#events"
            onClick={() => setOpen(false)}
            className={cn(
              buttonVariants({ variant: 'ghost' }),
              'min-h-11 w-full justify-start gap-3 px-3 text-sm text-[#131517]',
            )}
          >
            <Ticket className="size-4 text-[#5c6168]" aria-hidden="true" />
            <span>Events</span>
          </a>

          <a
            href="#calendars"
            onClick={() => setOpen(false)}
            className={cn(
              buttonVariants({ variant: 'ghost' }),
              'min-h-11 w-full justify-start gap-3 px-3 text-sm text-[#131517]',
            )}
          >
            <Calendar className="size-4 text-[#5c6168]" aria-hidden="true" />
            <span>Calendars</span>
          </a>

          <a
            href="#discover"
            onClick={() => setOpen(false)}
            className={cn(
              buttonVariants({ variant: 'ghost' }),
              'min-h-11 w-full justify-start gap-3 px-3 text-sm text-[#131517]',
            )}
          >
            <Compass className="size-4 text-[#5c6168]" aria-hidden="true" />
            <span>Discover</span>
          </a>

          <a
            href="#create-event"
            onClick={() => setOpen(false)}
            className={cn(
              buttonVariants({ variant: 'secondary' }),
              'mt-1 min-h-11 w-full justify-start gap-3 px-3 text-sm text-[#131517]',
            )}
          >
            <Plus className="size-4 text-[#5c6168]" aria-hidden="true" />
            <span>Create Event</span>
          </a>
        </nav>
      </DialogContent>
    </Dialog>
  );
}
