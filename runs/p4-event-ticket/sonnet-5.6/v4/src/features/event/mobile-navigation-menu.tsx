'use client';

import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface MobileNavigationMenuProps {
  menuLinks: { label: string; href: string }[];
}

export function MobileNavigationMenu({ menuLinks }: MobileNavigationMenuProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger
        aria-label="Open navigation menu"
        className="flex size-11 items-center justify-center rounded-lg text-tertiary md:hidden"
      >
        <Menu aria-hidden className="size-5" />
      </DialogTrigger>

      <DialogContent>
        <div className="flex items-center justify-between">
          <DialogTitle>Menu</DialogTitle>
          <DialogClose
            aria-label="Close navigation menu"
            className="flex size-11 items-center justify-center rounded-lg text-neutral-600"
          >
            <X aria-hidden className="size-5" />
          </DialogClose>
        </div>

        <nav aria-label="Mobile" className="mt-2 flex flex-col gap-2">
          {menuLinks.map(({ label, href }) => (
            <a
              key={label}
              href={href}
              onClick={() => setIsOpen(false)}
              className="flex min-h-11 items-center rounded-lg px-2 text-base font-medium text-neutral-900 hover:bg-neutral-100"
            >
              {label}
            </a>
          ))}
        </nav>
      </DialogContent>
    </Dialog>
  );
}
