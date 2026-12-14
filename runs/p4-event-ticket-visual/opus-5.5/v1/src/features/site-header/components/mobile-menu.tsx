'use client';

import { Bell, Menu, Plus, Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { CREATE_EVENT_HREF, NAV_LINKS } from '@/features/site-header/nav-links';

interface MobileMenuProps {
  clockDisplay: string;
  notificationsLabel: string;
}

const itemClassName =
  'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium text-ink-secondary outline-none hover:bg-control hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/20';

export function MobileMenu({ clockDisplay, notificationsLabel }: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  function close() {
    setOpen(false);
  }

  return (
    <div className="md:hidden">
      <button
        ref={toggleRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? 'Close menu' : 'Open menu'}
        onClick={() => setOpen((value) => !value)}
        className="-mr-2 flex size-11 items-center justify-center rounded-lg text-ink-secondary outline-none hover:bg-control focus-visible:ring-2 focus-visible:ring-neutral-900/20"
      >
        {open ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
      </button>

      <nav
        id={panelId}
        aria-label="Mobile"
        hidden={!open}
        className="absolute inset-x-3 top-full rounded-2xl border border-hairline bg-elevated p-2 shadow-xl"
      >
        <ul className="flex flex-col gap-2">
          {NAV_LINKS.map(({ label, href, icon: Icon }) => (
            <li key={label}>
              <a href={href} onClick={close} className={itemClassName}>
                <Icon aria-hidden className="size-4" />
                {label}
              </a>
            </li>
          ))}
          <li>
            <a href={CREATE_EVENT_HREF} onClick={close} className={itemClassName}>
              <Plus aria-hidden className="size-4" />
              Create Event
            </a>
          </li>
          <li>
            <button type="button" onClick={close} className={itemClassName}>
              <Search aria-hidden className="size-4" />
              Search
            </button>
          </li>
          <li>
            <button type="button" onClick={close} className={itemClassName}>
              <Bell aria-hidden className="size-4" />
              {notificationsLabel}
            </button>
          </li>
        </ul>
        <p className="mt-1 border-t border-hairline px-3 pt-2 pb-1 text-sm text-ink-tertiary tabular-nums">
          {clockDisplay}
        </p>
      </nav>
    </div>
  );
}
