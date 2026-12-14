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
  unreadNotifications: number;
}

const NAV_ITEMS = [
  { label: 'Events', href: '#events', icon: Ticket },
  { label: 'Calendars', href: '#calendars', icon: Calendar },
  { label: 'Discover', href: '#discover', icon: Compass },
] as const;

export function MobileNavMenu({
  clockDisplay,
  viewerName,
  unreadNotifications,
}: MobileNavMenuProps) {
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
            className="size-11 rounded-xl text-[var(--text-secondary)] hover:bg-black/[0.05] hover:text-[var(--text-primary)] md:hidden"
          />
        }
      >
        <Menu className="size-5" aria-hidden="true" />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),22rem)] p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <DialogTitle>Navigation</DialogTitle>
            <DialogDescription className="mt-0.5 text-xs text-[var(--text-secondary)] tabular-nums">
              {clockDisplay} · {viewerName}
            </DialogDescription>
          </div>

          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close navigation menu"
                className="size-11 rounded-xl text-[var(--text-secondary)]"
              />
            }
          >
            <X className="size-5" aria-hidden="true" />
          </DialogClose>
        </div>

        <nav aria-label="Mobile navigation" className="mt-4 flex flex-col gap-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.label}
                href={item.href}
                onClick={() => {
                  setOpen(false);
                }}
                className={cn(
                  buttonVariants({ variant: 'ghost' }),
                  'h-11 w-full justify-start gap-3 rounded-xl px-3 text-sm text-[var(--text-primary)] hover:bg-black/[0.04]',
                )}
              >
                <Icon className="size-4 text-[var(--text-secondary)]" aria-hidden="true" />
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="mt-4 flex flex-col gap-2 border-t border-black/[0.08] pt-4">
          <a
            href="#create-event"
            onClick={() => {
              setOpen(false);
            }}
            className={cn(
              buttonVariants({ variant: 'secondary' }),
              'h-11 w-full justify-start gap-3 rounded-xl px-3 text-sm text-[var(--text-primary)]',
            )}
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>Create Event</span>
          </a>

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setOpen(false);
              }}
              className="h-11 justify-center gap-2 rounded-xl text-sm"
            >
              <Search className="size-4" aria-hidden="true" />
              <span>Search</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setOpen(false);
              }}
              className="h-11 justify-center gap-2 rounded-xl text-sm"
            >
              <Bell className="size-4" aria-hidden="true" />
              <span>
                Alerts{unreadNotifications > 0 ? ` (${unreadNotifications})` : ''}
              </span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
