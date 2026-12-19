'use client';

import { Bell, Search, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import styles from './header.module.css';

function HeaderDialog({
  title,
  trigger,
  triggerClassName,
  children,
}: {
  title: string;
  trigger: ReactNode;
  triggerClassName: string;
  children: ReactNode;
}) {
  return (
    <Dialog>
      <DialogTrigger aria-label={title} className={triggerClassName}>{trigger}</DialogTrigger>
      <DialogContent>
        <div className={styles.dialogHead}>
          <DialogTitle>{title}</DialogTitle>
          <DialogClose render={<Button variant="ghost" size="icon" className={styles.iconControl} aria-label="Close" />}>
            <X size={18} aria-hidden="true" />
          </DialogClose>
        </div>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function EventSearch({ eventTitle }: { eventTitle: string }) {
  const [query, setQuery] = useState('');
  const matches = eventTitle.toLowerCase().includes(query.trim().toLowerCase());

  return (
    <HeaderDialog title="Search" trigger={<Search size={18} aria-hidden="true" />} triggerClassName={styles.iconControl}>
      <label className={styles.searchLabel}>
        Search events by title
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      {matches ? (
        <DialogClose nativeButton={false} render={<a className={buttonVariants({ variant: 'ghost' })} href="#event-details" />}>
          {eventTitle}
        </DialogClose>
      ) : (
        <p role="status" className={styles.searchEmpty}>No matching events.</p>
      )}
    </HeaderDialog>
  );
}

export function Notifications({ count }: { count: number }) {
  return (
    <HeaderDialog
      title="Notifications"
      trigger={<><Bell size={18} aria-hidden="true" />{count > 0 && <span className={styles.notificationDot} />}</>}
      triggerClassName={styles.iconControl}
    >
      <DialogDescription className="tabular-nums">
        {count === 0 ? 'You have no unread notifications.' : `${count} unread ${count === 1 ? 'notification' : 'notifications'}.`}
      </DialogDescription>
    </HeaderDialog>
  );
}

export function CreateEvent() {
  return (
    <HeaderDialog title="Create Event" trigger="Create Event" triggerClassName={styles.create}>
      <DialogDescription>Event creation is unavailable from this event page.</DialogDescription>
    </HeaderDialog>
  );
}
