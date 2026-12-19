'use client';

import { Bell, Search, X } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

export function EventSearch({ eventTitle }: { eventTitle: string }) {
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const matches = eventTitle.toLowerCase().includes(query.trim().toLowerCase());

  return (
    <Dialog onOpenChange={(open) => {
      if (!open) {
        setQuery('');
      }
    }}>
      <DialogTrigger className="header-icon" aria-label="Search">
        <Search size={20} aria-hidden="true" />
      </DialogTrigger>
      <DialogContent initialFocus={input}>
        <div className="navigation-dialog-heading">
          <DialogTitle>Search events</DialogTitle>
          <DialogClose className="header-icon" aria-label="Close search">
            <X size={19} aria-hidden="true" />
          </DialogClose>
        </div>
        <input
          ref={input}
          type="search"
          aria-label="Search events"
          className="navigation-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {matches ? (
          <DialogClose
            className="navigation-search-result"
            render={<a href="#event-details" />}
            nativeButton={false}
          >
            {eventTitle}
          </DialogClose>
        ) : <p className="navigation-search-result" role="status">No matching events.</p>}
      </DialogContent>
    </Dialog>
  );
}

export function Notifications({ unread }: { unread: number }) {
  const summary = unread === 0
    ? 'No unread notifications.'
    : `${unread} unread ${unread === 1 ? 'notification' : 'notifications'}.`;

  return (
    <Dialog>
      <DialogTrigger className="header-icon" aria-label="Notifications">
        <Bell size={20} aria-hidden="true" />
        {unread > 0 && <span className="notification-dot" />}
      </DialogTrigger>
      <DialogContent>
        <div className="navigation-dialog-heading">
          <DialogTitle>Notifications</DialogTitle>
          <DialogClose className="header-icon" aria-label="Close notifications">
            <X size={19} aria-hidden="true" />
          </DialogClose>
        </div>
        <DialogDescription>{summary}</DialogDescription>
      </DialogContent>
    </Dialog>
  );
}
