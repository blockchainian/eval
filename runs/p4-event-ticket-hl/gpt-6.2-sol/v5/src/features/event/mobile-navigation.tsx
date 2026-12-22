'use client';

import { Menu, X } from 'lucide-react';
import { useId, useRef, useState, type ReactNode } from 'react';

export function MobileNavigation({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const navigationId = useId();
  const trigger = useRef<HTMLButtonElement>(null);

  function closeMenu() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div className="relative md:hidden" onKeyDown={(event) => {
      if (open && event.key === 'Escape') {
        closeMenu();
      }
    }}>
      <button
        ref={trigger}
        type="button"
        aria-label="Menu"
        aria-expanded={open}
        aria-controls={navigationId}
        className="grid size-11 place-items-center"
        onClick={() => setOpen(!open)}
      >
        {open ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
      </button>
      <nav id={navigationId} hidden={!open} aria-label="Mobile navigation" className="absolute top-full right-0 z-10 w-44 rounded-xl border border-black/8 bg-[var(--surface-card)] p-2 shadow-lg">
        <div className="grid gap-2 px-2" onClick={closeMenu}>{children}</div>
        <a href="https://lu.ma/create" className="mt-2 flex min-h-11 items-center px-2">Create Event</a>
      </nav>
    </div>
  );
}
