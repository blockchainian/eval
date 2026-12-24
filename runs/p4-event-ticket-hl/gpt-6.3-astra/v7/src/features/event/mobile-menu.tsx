'use client';

import type { ReactNode } from 'react';
import { Menu, X } from 'lucide-react';
import { Dialog, DialogTrigger, DialogTitle, DialogContent, DialogClose } from '@/components/ui/dialog';

export function MobileMenu({ children }: { children: ReactNode }) {
  return (
    <Dialog>
      <DialogTrigger aria-label="Open menu" className="grid size-11 place-items-center md:hidden">
        <Menu />
      </DialogTrigger>
      <DialogContent>
        <div className="flex items-center justify-between">
          <DialogTitle>Menu</DialogTitle>
          <DialogClose className="grid size-11 place-items-center" aria-label="Close menu"><X /></DialogClose>
        </div>
        <nav className="mt-2 grid gap-2">{children}</nav>
      </DialogContent>
    </Dialog>
  );
}
