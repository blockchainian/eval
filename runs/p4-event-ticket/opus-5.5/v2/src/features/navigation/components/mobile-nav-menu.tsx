'use client';

import { Menu } from '@base-ui/react/menu';
import { Menu as MenuIcon, Plus } from 'lucide-react';
import Link from 'next/link';
import { CREATE_EVENT_HREF, NAV_ITEMS } from '@/features/navigation/nav-items';
import { cn } from '@/utils/cn';

const itemClassName =
  'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-ink-secondary outline-none select-none data-[highlighted]:bg-control data-[highlighted]:text-ink';

export function MobileNavMenu() {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label="Open navigation menu"
        className="inline-flex size-11 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-control hover:text-ink data-[popup-open]:bg-control"
      >
        <MenuIcon className="size-5" aria-hidden />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6} align="start" className="z-50">
          <Menu.Popup className="min-w-52 origin-[var(--transform-origin)] rounded-xl bg-elevated p-1.5 shadow-xl ring-1 ring-black/5 outline-none transition-[opacity,scale] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
            {NAV_ITEMS.map(({ label, href, icon: Icon, current }) => (
              <Menu.LinkItem
                key={label}
                closeOnClick
                aria-current={current ? 'page' : undefined}
                className={cn(itemClassName, current && 'text-ink')}
                render={<Link href={href} />}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </Menu.LinkItem>
            ))}
            <Menu.Separator className="mx-2 my-1 h-px bg-hairline" />
            <Menu.LinkItem
              closeOnClick
              className={itemClassName}
              render={<Link href={CREATE_EVENT_HREF} />}
            >
              <Plus className="size-4" aria-hidden />
              Create Event
            </Menu.LinkItem>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
