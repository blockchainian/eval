'use client';

import { Popover } from '@base-ui/react/popover';
import { Clock, Menu, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { CREATE_EVENT_HREF, NAV_ITEMS } from '@/features/navigation/nav-items';
import { cn } from '@/utils/cn';

const menuRowClassName =
  'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-ink-secondary transition-colors outline-none hover:bg-control hover:text-ink focus-visible:bg-control focus-visible:text-ink active:bg-control';

export function MobileNavMenu({ clockDisplay }: { clockDisplay: string }) {
  const [open, setOpen] = useState(false);

  function closeMenu() {
    setOpen(false);
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        aria-label="Open navigation menu"
        className={cn(
          buttonVariants({ variant: 'ghost', size: 'icon' }),
          'size-11 rounded-full text-ink-secondary hover:bg-control hover:text-ink active:bg-control data-[popup-open]:bg-control data-[popup-open]:text-ink md:hidden',
        )}
      >
        <Menu aria-hidden="true" className="size-5" />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={6} collisionPadding={16} className="z-50">
          <Popover.Popup
            aria-label="Navigation menu"
            className="w-64 max-w-[calc(100vw-2rem)] origin-[var(--transform-origin)] rounded-2xl border border-line bg-elevated p-2 shadow-xl outline-none transition-opacity duration-150 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0"
          >
            <nav aria-label="Main" className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;

                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    aria-current={item.current ? 'page' : undefined}
                    onClick={closeMenu}
                    className={cn(menuRowClassName, item.current && 'bg-control/60 text-ink')}
                  >
                    <Icon
                      aria-hidden="true"
                      className={cn('size-4', item.current ? 'text-ink-secondary' : 'text-ink-tertiary')}
                    />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div role="separator" className="my-2 h-px bg-line" />

            <Link href={CREATE_EVENT_HREF} onClick={closeMenu} className={menuRowClassName}>
              <Plus aria-hidden="true" className="size-4 text-ink-tertiary" />
              Create Event
            </Link>

            <p className="flex min-h-11 items-center gap-3 px-3 text-sm text-ink-secondary tabular-nums">
              <Clock aria-hidden="true" className="size-4 text-ink-tertiary" />
              {clockDisplay}
            </p>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
