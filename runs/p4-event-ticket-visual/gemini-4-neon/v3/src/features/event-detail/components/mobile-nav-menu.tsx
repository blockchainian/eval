'use client';

import {
  Bell,
  CalendarDays,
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
  { label: 'Events', href: '#event-top', icon: Ticket },
  { label: 'Calendars', href: '#presented-by', icon: CalendarDays },
  { label: 'Discover', href: '#featured-singapore', icon: Compass },
] as const;

export function MobileNavMenu({ clockDisplay }: MobileNavMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="md:hidden">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              aria-label="Open navigation menu"
              className="min-h-11 min-w-11 rounded-lg p-0 text-[#131517] hover:bg-black/[0.06]"
            />
          }
        >
          <Menu className="size-5" aria-hidden="true" />
        </DialogTrigger>
        <DialogContent className="w-[min(calc(100vw-2rem),20rem)] p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <DialogTitle className="text-base font-semibold text-[#131517]">
                Menu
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
                  className="min-h-11 min-w-11 rounded-lg p-0 text-[#5c6168]"
                />
              }
            >
              <X className="size-4" aria-hidden="true" />
            </DialogClose>
          </div>

          <nav aria-label="Mobile" className="mt-4">
            <ul className="flex flex-col gap-2">
              {NAV_ITEMS.map(({ label, href, icon: Icon }) => (
                <li key={label}>
                  <a
                    href={href}
                    onClick={() => setOpen(false)}
                    className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-[#131517] transition-colors hover:bg-black/[0.05]"
                  >
                    <Icon className="size-4 text-[#5c6168]" aria-hidden="true" />
                    <span>{label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-4 border-t border-black/[0.08] pt-4">
            <div className="flex flex-col gap-2">
              <a
                href="#create-event"
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center gap-3 rounded-lg bg-[#eeedf1] px-3 text-sm font-medium text-[#131517] transition-colors hover:bg-[#e3e2e8]"
              >
                <Plus className="size-4" aria-hidden="true" />
                <span>Create Event</span>
              </a>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  aria-label="Search events"
                  onClick={() => setOpen(false)}
                  className="min-h-11 flex-1 justify-start gap-2 px-3 text-[#131517]"
                >
                  <Search className="size-4 text-[#5c6168]" aria-hidden="true" />
                  <span>Search</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  aria-label="Notifications"
                  onClick={() => setOpen(false)}
                  className="min-h-11 flex-1 justify-start gap-2 px-3 text-[#131517]"
                >
                  <Bell className="size-4 text-[#5c6168]" aria-hidden="true" />
                  <span>Alerts</span>
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
