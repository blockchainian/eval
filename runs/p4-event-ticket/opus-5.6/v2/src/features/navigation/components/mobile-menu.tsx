'use client';

import { Popover } from '@base-ui/react/popover';
import { Menu, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { CREATE_EVENT_HREF, NAVIGATION_LINKS } from '@/features/navigation/navigation-links';
import { cn } from '@/utils/cn';

const MENU_LINK_CLASS_NAME =
  'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors hover:bg-control active:bg-control';

export function MobileMenu({ clockDisplay }: { clockDisplay: string }) {
  const [isOpen, setIsOpen] = useState(false);

  function closeMenu() {
    setIsOpen(false);
  }

  return (
    <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger
        aria-label="Open menu"
        className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'md:hidden')}
      >
        <Menu className="size-5" aria-hidden="true" />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={6} collisionPadding={16} className="z-40 md:hidden">
          <Popover.Popup
            aria-label="Menu"
            className="w-56 rounded-xl border border-subtle bg-elevated p-2 shadow-lg transition-opacity duration-150 outline-none data-[ending-style]:opacity-0 data-[starting-style]:opacity-0"
          >
            <nav aria-label="Mobile" className="flex flex-col gap-2">
              {NAVIGATION_LINKS.map(({ label, href, icon: Icon, isActive }) => (
                <Link
                  key={label}
                  href={href}
                  onClick={closeMenu}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(MENU_LINK_CLASS_NAME, isActive ? 'text-primary' : 'text-secondary')}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {label}
                </Link>
              ))}

              <Link
                href={CREATE_EVENT_HREF}
                onClick={closeMenu}
                className={cn(MENU_LINK_CLASS_NAME, 'text-primary')}
              >
                <Plus className="size-4" aria-hidden="true" />
                Create Event
              </Link>
            </nav>

            <p className="mt-2 border-t border-subtle px-3 pt-3 pb-1 text-xs text-secondary tabular-nums">
              {clockDisplay}
            </p>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
