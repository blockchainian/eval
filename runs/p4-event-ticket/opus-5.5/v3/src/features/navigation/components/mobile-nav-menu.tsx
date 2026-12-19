'use client';

import { Menu } from '@base-ui/react/menu';
import { Menu as MenuIcon, Plus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { CREATE_EVENT_HREF, NAV_ITEMS } from '@/features/navigation/nav-items';
import { cn } from '@/utils/cn';

const itemClassName =
  'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-ink outline-none select-none data-[highlighted]:bg-control';

export function MobileNavMenu() {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        aria-label="Open navigation menu"
        className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'size-11 rounded-full')}
      >
        <MenuIcon aria-hidden className="size-5" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={8} className="z-50 outline-none">
          <Menu.Popup
            aria-label="Navigation"
            className="flex w-56 origin-[var(--transform-origin)] flex-col gap-1 rounded-xl border border-hairline bg-elevated p-1.5 shadow-xl transition-[opacity,transform] duration-150 outline-none data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0"
          >
            {NAV_ITEMS.map(({ label, href, icon: Icon, isActive }) => (
              <Menu.LinkItem
                key={label}
                href={href}
                closeOnClick
                aria-current={isActive ? 'page' : undefined}
                className={cn(itemClassName, isActive ? 'text-ink' : 'text-ink-secondary')}
              >
                <Icon aria-hidden className="size-4" />
                {label}
              </Menu.LinkItem>
            ))}
            <Menu.Separator className="my-1 h-px bg-hairline" />
            <Menu.LinkItem href={CREATE_EVENT_HREF} closeOnClick className={itemClassName}>
              <Plus aria-hidden className="size-4" />
              Create Event
            </Menu.LinkItem>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
