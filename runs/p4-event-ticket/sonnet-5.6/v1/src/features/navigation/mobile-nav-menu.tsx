'use client';

import { Menu } from '@base-ui/react/menu';
import { Menu as MenuIcon, Plus } from 'lucide-react';

import { buttonVariants } from '@/components/ui/button';
import { primaryLinks } from '@/features/navigation/primary-links';
import { cn } from '@/utils/cn';

const menuItemClassName =
  'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-[var(--text-secondary)] outline-none data-highlighted:bg-[var(--surface-control)] data-highlighted:text-[var(--text-primary)] aria-[current=page]:text-[var(--text-primary)]';

export function MobileNavMenu() {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label="Open menu"
        className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'size-11 md:hidden')}
      >
        <MenuIcon aria-hidden="true" className="size-5" />
      </Menu.Trigger>

      <Menu.Portal>
        <Menu.Positioner align="start" sideOffset={8} collisionPadding={16} className="z-50">
          <Menu.Popup className="flex w-56 flex-col gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2 shadow-lg outline-none">
            {primaryLinks.map(({ label, href, icon: LinkIcon, isCurrent }) => (
              <Menu.LinkItem
                key={label}
                href={href}
                closeOnClick
                aria-current={isCurrent ? 'page' : undefined}
                className={menuItemClassName}
              >
                <LinkIcon aria-hidden="true" className="size-4" />
                {label}
              </Menu.LinkItem>
            ))}

            <Menu.LinkItem href="#" closeOnClick className={menuItemClassName}>
              <Plus aria-hidden="true" className="size-4" />
              Create Event
            </Menu.LinkItem>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
