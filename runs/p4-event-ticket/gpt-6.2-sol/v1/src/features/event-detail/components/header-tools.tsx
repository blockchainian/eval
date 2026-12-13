'use client';

import { Bell, Menu, Search } from 'lucide-react';
import { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { DialogClose } from '@/components/ui/dialog';
import { navigation } from '@/features/event-detail/components/navigation';

export function SearchEvents({ title }: { title: string }) {
  const [query, setQuery] = useState('');
  const matches = title.toLowerCase().includes(query.trim().toLowerCase());

  return (
    <Modal title="Search" triggerProps={{ className: 'quiet-icon', 'aria-label': 'Search' }} trigger={<Search size={19} />}>
      <div className="dialog-form">
        <label htmlFor="find-event">Find an event</label>
        <input id="find-event" type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>
      {matches
        ? <DialogClose render={<a href="#event-title" className="search-result" />} nativeButton={false}>{title}</DialogClose>
        : <p className="form-feedback" role="status">No events found.</p>}
    </Modal>
  );
}

export function Notifications({ count }: { count: number }) {
  return (
    <Modal
      title="Notifications"
      description={count === 0 ? 'You’re all caught up.' : `You have ${count} unread ${count === 1 ? 'notification' : 'notifications'}.`}
      triggerProps={{ className: 'quiet-icon', 'aria-label': 'Notifications' }}
      trigger={<Bell size={19} />}
    />
  );
}

export function MobileNavigation({ clock, discoverHref }: { clock: string; discoverHref: string }) {
  return (
    <div className="mobile-navigation">
      <Modal title="Menu" triggerProps={{ className: 'quiet-icon', 'aria-label': 'Open navigation menu' }} trigger={<Menu size={22} />}>
        <nav className="menu-links" aria-label="Mobile navigation">
          {navigation.map(({ label, href, icon: Icon }) => (
            <DialogClose key={label} render={<a href={label === 'Discover' ? discoverHref : href} />} nativeButton={false}><Icon size={17} /> {label}</DialogClose>
          ))}
          <CreateEvent />
          <span className="viewer-clock">{clock}</span>
        </nav>
      </Modal>
    </div>
  );
}

export function CreateEvent() {
  return (
    <Modal title="Create Event" description="Event creation is unavailable from this meetup page." triggerProps={{ className: 'create-event' }} trigger="Create Event" />
  );
}
