'use client';

import { Menu } from '@base-ui/react/menu';
import { Menu as MenuIcon } from 'lucide-react';

import { createEventLink, navigationLinks } from '@/features/navigation/navigation-links';

const menuLinkClassName =
  'flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-secondary outline-none data-highlighted:bg-control focus-visible:ring-2 focus-visible:ring-neutral-900/60';

export function MobileNavigationMenu({ clockDisplay }: { clockDisplay: string }) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        aria-label="Open navigation menu"
        className="flex size-11 items-center justify-center rounded-lg text-tertiary outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/60 md:hidden"
      >
        <MenuIcon aria-hidden className="size-5" />
      </Menu.Trigger>

      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={4} className="z-50 md:hidden">
          <Menu.Popup className="w-56 rounded-xl border border-subtle bg-elevated p-1 shadow-lg outline-none">
            {navigationLinks.map(({ label, href, icon: Icon }) => (
              <Menu.LinkItem key={href} href={href} closeOnClick className={menuLinkClassName}>
                <Icon aria-hidden className="size-4 text-tertiary" />
                {label}
              </Menu.LinkItem>
            ))}

            <Menu.Separator className="my-1 h-px bg-subtle" />

            <Menu.LinkItem href={createEventLink.href} closeOnClick className={menuLinkClassName}>
              {createEventLink.label}
            </Menu.LinkItem>

            <p className="px-3 py-2 text-sm text-tertiary">{clockDisplay}</p>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
