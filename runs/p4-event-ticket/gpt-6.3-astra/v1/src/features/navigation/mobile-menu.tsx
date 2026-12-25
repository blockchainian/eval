'use client';

import { Popover } from '@base-ui/react/popover';
import { Menu } from 'lucide-react';
import type { ReactNode } from 'react';

export function MobileMenu({ children }: { children: ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label="Navigation Menu"
        className="grid size-11 place-items-center rounded-full hover:bg-black/5 active:bg-black/10 motion-safe:transition-colors md:hidden"
      >
        <Menu size={20} aria-hidden />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner sideOffset={6} className="z-20 md:hidden">
          <Popover.Popup
            aria-label="Navigation Menu"
            className="grid min-w-48 gap-2 rounded-2xl border border-(--border-subtle) bg-(--surface-elevated) p-2 text-sm font-medium text-(--text-secondary)"
          >
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
