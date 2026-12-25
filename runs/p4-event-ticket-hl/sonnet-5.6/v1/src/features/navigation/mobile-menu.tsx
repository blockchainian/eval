'use client';

import { Menu } from '@base-ui/react/menu';
import { Menu as MenuIcon } from 'lucide-react';
import { createEventLink, navigationLinks } from '@/features/navigation/navigation-links';

export function MobileMenu() {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label="Open menu"
        className="flex size-11 items-center justify-center rounded-lg text-soft outline-none focus-visible:ring-2 focus-visible:ring-ink/30 md:hidden"
      >
        <MenuIcon aria-hidden className="size-5" />
      </Menu.Trigger>

      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={4} className="z-50">
          <Menu.Popup className="flex w-48 flex-col gap-2 rounded-xl bg-elevated p-2 shadow-xl ring-1 ring-line outline-none">
            {[...navigationLinks, createEventLink].map((link) => (
              <Menu.LinkItem
                key={link.href}
                href={link.href}
                closeOnClick
                className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-ink outline-none data-[highlighted]:bg-control"
              >
                {link.label}
              </Menu.LinkItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
