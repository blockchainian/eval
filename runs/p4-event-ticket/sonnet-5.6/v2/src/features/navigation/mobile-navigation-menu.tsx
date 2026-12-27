'use client';

import { Popover } from '@base-ui/react/popover';
import { MenuIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { navigationLinks } from './navigation-links';

const menuLinkClassName =
  'flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-secondary outline-none hover:bg-control hover:text-primary focus-visible:ring-2 focus-visible:ring-secondary';

export function MobileNavigationMenu({ clockDisplay }: { clockDisplay: string }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  function closeMenu() {
    setIsMenuOpen(false);
  }

  return (
    <Popover.Root open={isMenuOpen} onOpenChange={setIsMenuOpen}>
      <Popover.Trigger
        aria-label="Open menu"
        className="flex size-11 items-center justify-center rounded-lg text-secondary outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-secondary md:hidden"
      >
        <MenuIcon className="size-5" aria-hidden="true" />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={4} className="z-40 md:hidden">
          <Popover.Popup
            aria-label="Menu"
            className="w-60 origin-(--transform-origin) rounded-2xl bg-elevated p-2 shadow-xl ring-1 ring-hairline outline-none transition duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 motion-reduce:transition-none"
          >
            <nav aria-label="Secondary">
              <ul className="flex flex-col gap-2">
                {navigationLinks.map(({ label, href, Icon }) => (
                  <li key={label}>
                    <a href={href} onClick={closeMenu} className={menuLinkClassName}>
                      <Icon className="size-4" />
                      {label}
                    </a>
                  </li>
                ))}

                <li>
                  <a href="#" onClick={closeMenu} className={menuLinkClassName}>
                    <PlusIcon className="size-4" aria-hidden="true" />
                    Create Event
                  </a>
                </li>
              </ul>

              <p className="mt-2 border-t border-hairline px-3 pt-3 pb-1 text-sm text-tertiary">
                {clockDisplay}
              </p>
            </nav>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
