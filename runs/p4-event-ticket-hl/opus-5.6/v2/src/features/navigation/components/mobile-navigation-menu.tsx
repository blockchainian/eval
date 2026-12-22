'use client';

import { Popover } from '@base-ui/react/popover';
import { Menu } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  CREATE_EVENT_LINK,
  PRIMARY_NAVIGATION_LINKS,
} from '@/features/navigation/navigation-links';

const MENU_LINK_CLASS_NAME =
  'flex min-h-11 items-center gap-3 rounded-lg px-3 text-base font-medium text-primary outline-none hover:bg-control focus-visible:ring-2 focus-visible:ring-primary/70';

export function MobileNavigationMenu({ clockDisplay }: { clockDisplay: string }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  function closeMenu() {
    setIsMenuOpen(false);
  }

  return (
    <Popover.Root open={isMenuOpen} onOpenChange={setIsMenuOpen}>
      <Popover.Trigger
        render={<Button variant="ghost" size="icon" className="-mr-2 md:hidden" />}
        aria-label="Open menu"
      >
        <Menu aria-hidden="true" className="size-5" />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={8} className="z-40 md:hidden">
          <Popover.Popup
            aria-label="Site menu"
            className="w-64 rounded-2xl bg-elevated p-2 shadow-xl ring-1 ring-black/5 outline-none transition-opacity duration-150 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0"
          >
            <nav aria-label="Mobile" className="flex flex-col gap-2">
              {PRIMARY_NAVIGATION_LINKS.map(({ label, href, Icon }) => (
                <a key={href} href={href} onClick={closeMenu} className={MENU_LINK_CLASS_NAME}>
                  <Icon aria-hidden="true" className="size-4 text-tertiary" />
                  {label}
                </a>
              ))}
              <a
                href={CREATE_EVENT_LINK.href}
                onClick={closeMenu}
                className={MENU_LINK_CLASS_NAME}
              >
                {CREATE_EVENT_LINK.label}
              </a>
            </nav>

            <p className="mt-2 border-t border-subtle px-3 pt-3 pb-2 text-sm text-tertiary">
              {clockDisplay}
            </p>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
