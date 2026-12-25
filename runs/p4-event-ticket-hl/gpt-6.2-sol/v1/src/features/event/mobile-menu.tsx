'use client';

import { Menu, X } from 'lucide-react';
import { useId, useRef, useState } from 'react';

export function MobileMenu({ links }: { links: Array<{ label: string; href: string }> }) {
  const [expanded, setExpanded] = useState(false);
  const menuId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const MenuIcon = expanded ? X : Menu;

  return (
    <div
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setExpanded(false);
        }
      }}
      onKeyDown={(event) => {
        if (expanded && event.key === 'Escape') {
          setExpanded(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label="Menu"
        aria-expanded={expanded}
        aria-controls={menuId}
        className="grid size-11 cursor-pointer place-items-center rounded-lg"
        onClick={() => setExpanded(!expanded)}
      >
        <MenuIcon aria-hidden="true" size={21} />
      </button>
      <nav
        id={menuId}
        aria-label="Event navigation"
        hidden={!expanded}
        className="absolute top-full right-4 w-[min(220px,calc(100vw-32px))] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2 shadow-lg"
      >
        <ul className="grid gap-2">
          {links.map(({ label, href }) => (
            <li key={label}>
              <a
                href={href}
                className="flex min-h-11 items-center rounded-md px-3 hover:bg-[#e9ebed]"
                onClick={() => {
                  setExpanded(false);
                  trigger.current?.focus();
                }}
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
