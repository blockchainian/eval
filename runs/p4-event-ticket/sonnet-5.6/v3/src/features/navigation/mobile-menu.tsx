'use client';

import { Popover } from '@base-ui/react/popover';
import { Menu as MenuIcon } from 'lucide-react';
import { createEventLink, navigationLinks } from '@/features/navigation/navigation-links';

export function MobileMenu() {
  const menuLinks = [...navigationLinks, createEventLink];

  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label="Open menu"
        className="inline-flex size-11 items-center justify-center rounded-full text-(--text-secondary) md:hidden"
      >
        <MenuIcon aria-hidden="true" className="size-5" />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={8} className="z-50">
          <Popover.Popup className="w-56 rounded-xl bg-(--surface-elevated) p-2 shadow-xl ring-1 ring-black/5 outline-none">
            <nav aria-label="Mobile">
              <ul className="flex flex-col gap-2">
                {menuLinks.map(({ label, href }) => (
                  <li key={label}>
                    <a
                      href={href}
                      className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-(--text-primary) hover:bg-(--surface-control)"
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
