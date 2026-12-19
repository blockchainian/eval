'use client';

import { useState } from 'react';
import { Menu } from 'lucide-react';
import { SiteNavigation } from '@/features/event/site-navigation';

export function MobileMenu() {
  const [open, setOpen] = useState(false);

  return (
    <div className="mobile-menu">
      <button
        type="button"
        className="icon-link"
        aria-label="Navigation menu"
        aria-expanded={open}
        aria-controls="mobile-navigation"
        onClick={() => setOpen(!open)}
      >
        <Menu size={22} />
      </button>
      <nav
        id="mobile-navigation"
        aria-label="Main navigation"
        hidden={!open}
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest('a')) {
            setOpen(false);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.currentTarget.parentElement?.querySelector('button')?.focus();
            setOpen(false);
          }
        }}
      >
        <SiteNavigation />
        <a href="https://luma.com/create">Create Event</a>
      </nav>
    </div>
  );
}
