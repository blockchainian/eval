'use client';

import { Menu } from '@base-ui/react/menu';
import { Menu as MenuIcon } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/utils/cn';

interface NavItem {
  label: string;
  href: string;
}

export function MobileNavMenu({ items }: { items: NavItem[] }) {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label="Open navigation menu"
        className={cn(
          buttonVariants({ variant: 'ghost', size: 'icon-compact' }),
          'rounded-full text-ink-secondary md:hidden [&_svg]:size-5',
        )}
      >
        <MenuIcon aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6} align="end" className="z-50 outline-none">
          <Menu.Popup className="min-w-48 rounded-xl bg-elevated p-1.5 shadow-xl ring-1 ring-black/5 outline-none transition-[opacity,scale] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
            {items.map((item) => (
              <Menu.LinkItem
                key={item.label}
                href={item.href}
                closeOnClick
                className="flex min-h-11 items-center rounded-lg px-3 text-[15px] font-medium text-ink outline-none data-[highlighted]:bg-control"
              >
                {item.label}
              </Menu.LinkItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
