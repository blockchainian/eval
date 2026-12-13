'use client';

import { Bell, CalendarDays, CalendarRange, Compass, Menu, Plus, Search } from 'lucide-react';
import { useRef, useState } from 'react';
import { Modal } from './modal';

export function CreateEvent({ mobile = false }: { mobile?: boolean }) {
  return (
    <Modal
      title="Create Event"
      description="Event creation is unavailable here."
      trigger={
        <button type="button" className={mobile ? 'menu-item' : 'event-button create-event'}>
          <Plus size={16} aria-hidden="true" /> Create Event
        </button>
      }
    />
  );
}

export function SearchEvents({ eventTitle }: { eventTitle: string }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const visible = eventTitle.toLowerCase().includes(query.trim().toLowerCase());

  return (
    <Modal
      title="Search"
      open={open}
      onOpenChange={(value) => {
        if (value) {
          setQuery('');
        }
        setOpen(value);
      }}
      trigger={<button type="button" className="icon-control header-icon" aria-label="Search" title="Search"><Search size={19} /></button>}
    >
      <div className="modal-form">
        <label>
          <span className="sr-only">Search events</span>
          <input type="search" placeholder="Search events" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        {visible ? (
          <a className="event-button search-result" href="#event-title" onClick={() => setOpen(false)}>{eventTitle}</a>
        ) : <p className="modal-feedback" role="status">No matching events.</p>}
      </div>
    </Modal>
  );
}

export function Notifications({ count }: { count: number }) {
  return (
    <Modal
      title="Notifications"
      description={count === 0 ? 'You’re all caught up.' : `${count} unread ${count === 1 ? 'notification' : 'notifications'}.`}
      trigger={
        <button type="button" className="icon-control header-icon" aria-label="Notifications" title="Notifications">
          <Bell size={19} />
          {count > 0 && <span className="notification-dot" />}
        </button>
      }
    />
  );
}

export function MobileNavigation({ clockDisplay }: { clockDisplay: string }) {
  const menu = useRef<HTMLDetailsElement>(null);

  function close() {
    if (menu.current) {
      menu.current.open = false;
    }
  }

  return (
    <details ref={menu} className="mobile-navigation" onKeyDown={(event) => {
      if (event.key === 'Escape' && menu.current?.open) {
        close();
        menu.current.querySelector('summary')?.focus();
      }
    }}>
      <summary className="icon-control header-icon" aria-label="Menu"><Menu size={20} /></summary>
      <nav aria-label="Mobile navigation" className="mobile-links">
        <a className="menu-item" href="#event" aria-current="page" onClick={close}><CalendarDays size={16} /> Events</a>
        <a className="menu-item" href="#calendar" onClick={close}><CalendarRange size={16} /> Calendars</a>
        <a className="menu-item" href="#about" onClick={close}><Compass size={16} /> Discover</a>
        <CreateEvent mobile />
        <span className="mobile-time">{clockDisplay}</span>
      </nav>
    </details>
  );
}
