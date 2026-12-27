'use client';

import { Popover } from '@base-ui/react/popover';
import { Menu } from 'lucide-react';
import { useState, type ReactNode } from 'react';

export function MobileNavigation({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);

  return (
    <Popover.Root open={isOpen} onOpenChange={setOpen}>
      <Popover.Trigger aria-label="Menu" className="grid size-11 place-items-center md:hidden">
        <Menu />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="end" className="z-10 md:hidden">
          <Popover.Popup className="w-48 rounded-xl bg-white p-4 shadow-lg">
            <nav className="grid gap-2" onClick={() => setOpen(false)}>{children}</nav>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
