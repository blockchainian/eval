'use client';

import { Menu } from '@base-ui/react/menu';
import { Menu as MenuIcon, Plus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { CREATE_EVENT_HREF, PRIMARY_NAV_ITEMS } from '@/features/site-header/nav-items';
import { cn } from '@/utils/cn';

const itemClassName =
  'flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] font-medium text-ink outline-none data-[highlighted]:bg-control';

/** Collapsed secondary navigation for viewports below the md breakpoint. */
export function MobileNavMenu({ clockDisplay }: { clockDisplay: string }) {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label="Open navigation menu"
        className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'size-11 text-ink-secondary')}
      >
        <MenuIcon className="size-5" aria-hidden />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={8} align="end" className="z-50 outline-none">
          <Menu.Popup
            aria-label="Navigation"
            className="flex w-60 flex-col gap-1 rounded-2xl bg-elevated p-2 shadow-xl ring-1 ring-black/5 outline-none transition-[opacity,scale] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0"
          >
            {PRIMARY_NAV_ITEMS.map(({ label, href, icon: Icon }) => (
              <Menu.LinkItem key={href} href={href} className={itemClassName}>
                <Icon className="size-4 text-ink-tertiary" aria-hidden />
                {label}
              </Menu.LinkItem>
            ))}
            <Menu.LinkItem href={CREATE_EVENT_HREF} className={itemClassName}>
              <Plus className="size-4 text-ink-tertiary" aria-hidden />
              Create Event
            </Menu.LinkItem>
            <p className="border-t border-subtle px-3 pt-2 pb-1 text-sm text-ink-tertiary">{clockDisplay}</p>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
