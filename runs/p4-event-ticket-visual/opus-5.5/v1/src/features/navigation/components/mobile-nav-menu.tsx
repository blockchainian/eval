'use client';

import { Menu } from '@base-ui/react/menu';
import { Menu as MenuIcon } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { NavIcon } from '@/features/navigation/components/nav-icon';
import { CREATE_EVENT_ITEM, NAV_ITEMS } from '@/features/navigation/nav-items';
import { cn } from '@/utils/cn';

const ITEM_CLASS_NAME =
  'flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] font-medium text-ink-secondary outline-none data-[highlighted]:bg-control data-[highlighted]:text-ink';

export function MobileNavMenu() {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label="Open navigation menu"
        className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'text-ink-secondary')}
      >
        <MenuIcon aria-hidden className="size-5" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={8} align="start" className="z-50">
          <Menu.Popup className="min-w-56 origin-[var(--transform-origin)] rounded-xl bg-elevated p-1.5 shadow-xl ring-1 ring-line outline-none transition-[opacity,scale] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
            {NAV_ITEMS.map((item) => (
              <Menu.LinkItem key={item.label} href={item.href} className={ITEM_CLASS_NAME}>
                <NavIcon icon={item.icon} />
                {item.label}
              </Menu.LinkItem>
            ))}
            <Menu.Separator className="my-1 h-px bg-line" />
            <Menu.LinkItem href={CREATE_EVENT_ITEM.href} className={ITEM_CLASS_NAME}>
              {CREATE_EVENT_ITEM.label}
            </Menu.LinkItem>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
