'use client';

import { Menu, X } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { CREATE_EVENT_HREF, SECONDARY_NAV_LINKS } from '@/features/navigation/nav-links';
import { cn } from '@/utils/cn';

const menuLinkClassName =
  'flex min-h-11 items-center gap-3 rounded-lg px-3 text-base font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-control)]';

export function MobileMenu() {
  return (
    <Dialog>
      <DialogTrigger
        aria-label="Open menu"
        className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'size-11 md:hidden')}
      >
        <Menu className="size-5" aria-hidden />
      </DialogTrigger>
      <DialogContent className="top-2 right-2 left-auto w-[min(calc(100vw-1rem),20rem)] translate-x-0 translate-y-0 p-3 data-[ending-style]:scale-100 data-[ending-style]:opacity-0 data-[starting-style]:scale-100 data-[starting-style]:opacity-0">
        <div className="flex items-center justify-between pl-3">
          <DialogTitle>Menu</DialogTitle>
          <DialogClose
            aria-label="Close menu"
            className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'size-11')}
          >
            <X className="size-5" aria-hidden />
          </DialogClose>
        </div>
        <nav aria-label="Mobile" className="mt-2">
          <ul className="flex flex-col gap-2">
            {SECONDARY_NAV_LINKS.map(({ label, href, icon: Icon }) => (
              <li key={label}>
                <a href={href} className={menuLinkClassName}>
                  <Icon className="size-5 text-[var(--text-secondary)]" aria-hidden />
                  {label}
                </a>
              </li>
            ))}
            <li className="border-t border-[var(--border-subtle)] pt-2">
              <a href={CREATE_EVENT_HREF} className={menuLinkClassName}>
                Create Event
              </a>
            </li>
          </ul>
        </nav>
      </DialogContent>
    </Dialog>
  );
}
