'use client';

import { Bell, Menu, Search, X } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTrigger } from '@/components/ui/dialog';
import { DialogHeading } from './dialog-heading';

export function HeaderTools({ title, unread }: { title: string; unread: number }) {
  const [query, setQuery] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  const matches = title.toLowerCase().includes(query.trim().toLowerCase());

  return (
    <>
      <Dialog onOpenChange={(open) => { if (!open) { setQuery(''); } }}>
        <DialogTrigger className="header-icon" aria-label="Search"><Search size={20} aria-hidden="true" /></DialogTrigger>
        <DialogContent initialFocus={searchInput}>
          <DialogHeading title="Search events" />
          <DialogDescription className="sr-only">Find an event by title.</DialogDescription>
          <label htmlFor="event-search" className="sr-only">Search by title</label>
          <input ref={searchInput} id="event-search" className="header-search" type="search" value={query}
            onChange={(event) => setQuery(event.target.value)} />
          {matches ? (
            <DialogClose render={<a href="#event-title" className={buttonVariants({ variant: 'secondary', size: 'lg', className: 'mt-3 w-full' })} />}
              nativeButton={false}>{title}</DialogClose>
          ) : <p className="mt-3 text-sm" role="status">No events found.</p>}
        </DialogContent>
      </Dialog>
      <Dialog>
        <DialogTrigger className="header-icon" aria-label="Notifications"><Bell size={20} aria-hidden="true" /></DialogTrigger>
        <DialogContent>
          <DialogHeading title="Notifications" />
          <DialogDescription>{unread ? `${unread} unread ${unread === 1 ? 'notification' : 'notifications'}` : 'No unread notifications.'}</DialogDescription>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function MobileNavigation({ children }: { children: ReactNode }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div className="mobile-navigation"
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) { setOpen(false); } }}
      onKeyDown={(event) => { if (event.key === 'Escape' && open) { close(); } }}>
      <button ref={trigger} className="header-icon" type="button" aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={open} aria-controls="mobile-primary-nav" onClick={() => setOpen(!open)}>
        {open ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
      </button>
      <nav id="mobile-primary-nav" aria-label="Primary" hidden={!open} onClick={(event) => {
        if (event.target instanceof Element && event.target.closest('a')) {
          close();
        }
      }}>{children}</nav>
    </div>
  );
}
