'use client';

import { Popover } from '@base-ui/react/popover';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { buttonVariants } from '@/components/ui/button';
import {
  CREATE_EVENT_HREF,
  NAVIGATION_DESTINATIONS,
} from '@/features/navigation/navigation-destinations';
import { cn } from '@/utils/cn';

interface MobileNavigationMenuProps {
  clockDisplay: string;
}

export function MobileNavigationMenu({ clockDisplay }: MobileNavigationMenuProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const MenuIcon = isMenuOpen ? X : Menu;

  function closeMenu() {
    setIsMenuOpen(false);
  }

  return (
    <Popover.Root open={isMenuOpen} onOpenChange={setIsMenuOpen}>
      <Popover.Trigger
        aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        className={cn(buttonVariants({ variant: 'ghost' }), 'size-11 px-0 md:hidden')}
      >
        <MenuIcon aria-hidden className="size-5" />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={8} collisionPadding={16} className="z-40 md:hidden">
          <Popover.Popup
            aria-label="Navigation menu"
            className="w-60 rounded-2xl bg-elevated p-2 shadow-xl ring-1 ring-black/5 outline-none"
          >
            <nav aria-label="Main" className="grid gap-2">
              {NAVIGATION_DESTINATIONS.map(({ label, href, icon: DestinationIcon }) => (
                <a
                  key={href}
                  href={href}
                  onClick={closeMenu}
                  className={cn(buttonVariants({ variant: 'ghost', size: 'lg' }), 'justify-start px-3')}
                >
                  <DestinationIcon aria-hidden className="size-4" />
                  {label}
                </a>
              ))}

              <a
                href={CREATE_EVENT_HREF}
                onClick={closeMenu}
                className={cn(buttonVariants({ variant: 'soft', size: 'lg' }), 'px-3')}
              >
                Create Event
              </a>
            </nav>

            <p className="px-3 pt-3 pb-1 text-sm text-tertiary">{clockDisplay}</p>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
