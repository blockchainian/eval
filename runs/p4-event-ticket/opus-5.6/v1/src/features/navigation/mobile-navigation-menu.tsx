'use client';

import { Popover } from '@base-ui/react/popover';
import { Menu, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { navigationLinks } from '@/features/navigation/navigation-links';
import { cn } from '@/utils/cn';

const menuRowClassName = 'w-full justify-start gap-3 text-ink';

export function MobileNavigationMenu({ clockDisplay }: { clockDisplay: string }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger
        aria-label="Menu"
        className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'md:hidden')}
      >
        <Menu aria-hidden className="size-5" />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={4} className="z-40 md:hidden">
          <Popover.Popup
            aria-label="Menu"
            className="w-60 rounded-2xl bg-elevated p-2 shadow-xl ring-1 ring-black/5 outline-none transition-opacity duration-150 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0"
          >
            <nav aria-label="Primary">
              <ul className="flex flex-col gap-2">
                {navigationLinks.map(({ label, href, icon: LinkIcon, isCurrentPage }) => (
                  <li key={label}>
                    <Link
                      href={href}
                      aria-current={isCurrentPage ? 'page' : undefined}
                      onClick={() => setIsOpen(false)}
                      className={cn(
                        buttonVariants({ variant: 'ghost' }),
                        menuRowClassName,
                        isCurrentPage && 'bg-control',
                      )}
                    >
                      <LinkIcon aria-hidden className="size-4" />
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="mt-2 border-t border-hairline pt-2">
              <Button variant="ghost" className={menuRowClassName}>
                <Plus aria-hidden className="size-4" />
                Create Event
              </Button>

              <p className="px-3.5 py-2 text-sm text-ink-muted tabular-nums">{clockDisplay}</p>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
