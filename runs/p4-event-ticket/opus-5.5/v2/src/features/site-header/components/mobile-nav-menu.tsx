'use client';

import { Menu } from '@base-ui/react/menu';
import { Menu as MenuIcon, Plus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { CREATE_EVENT_HREF, NAV_ITEMS } from '@/features/site-header/nav-items';
import { cn } from '@/utils/cn';

const itemClassName =
  'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-fg outline-none data-[highlighted]:bg-control';

export function MobileNavMenu() {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label="Open navigation menu"
        className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'size-11 text-fg' })}
      >
        <MenuIcon className="size-5" aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={8} align="end" className="z-50">
          <Menu.Popup
            aria-label="Site navigation"
            className="min-w-52 origin-[var(--transform-origin)] rounded-2xl border border-line bg-elevated p-1.5 shadow-xl transition-[opacity,scale] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0"
          >
            {NAV_ITEMS.map(({ label, href, icon: Icon, current }) => (
              <Menu.LinkItem
                key={label}
                href={href}
                aria-current={current ? 'page' : undefined}
                className={cn(itemClassName, !current && 'text-fg-secondary')}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </Menu.LinkItem>
            ))}
            <Menu.Separator className="mx-2 my-1 h-px bg-line" />
            <Menu.LinkItem href={CREATE_EVENT_HREF} className={itemClassName}>
              <Plus className="size-4" aria-hidden="true" />
              Create Event
            </Menu.LinkItem>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
