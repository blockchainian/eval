'use client';

import { Popover } from '@base-ui/react/popover';
import { Menu, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { navigationLinks } from '@/features/navigation/navigation-links';

const menuRowClassName =
  'flex min-h-11 w-full items-center justify-start gap-3 rounded-lg px-3 text-sm font-medium text-ink-secondary transition-colors outline-none hover:bg-control hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/70 aria-[current=page]:text-ink';

export function MobileMenu({ clockDisplay }: { clockDisplay: string }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Open menu"
            className="-mr-2.5 text-ink-secondary md:hidden"
          />
        }
      >
        <Menu aria-hidden className="size-5" />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={8} collisionPadding={16} className="z-40 md:hidden">
          <Popover.Popup
            aria-label="Menu"
            className="w-56 rounded-2xl border border-hairline bg-elevated p-2 shadow-xl transition-opacity duration-150 outline-none data-[ending-style]:opacity-0 data-[starting-style]:opacity-0"
          >
            <nav aria-label="Mobile">
              <ul className="space-y-2">
                {navigationLinks.map(({ label, href, Icon, isActive }) => (
                  <li key={label}>
                    <Link
                      href={href}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => setIsOpen(false)}
                      className={menuRowClassName}
                    >
                      <Icon aria-hidden className="size-4" />
                      {label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Button variant="ghost" className={menuRowClassName}>
                    <Plus aria-hidden className="size-4" />
                    Create Event
                  </Button>
                </li>
              </ul>

              <p className="mt-2 border-t border-hairline px-3 pt-3 pb-1 text-sm text-ink-secondary tabular-nums">
                {clockDisplay}
              </p>
            </nav>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
