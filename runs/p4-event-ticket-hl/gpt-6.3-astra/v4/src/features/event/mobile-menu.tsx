'use client';

import { Menu, X } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogClose,
} from '@/components/ui/dialog';

export function MobileMenu({ children }: { children: ReactNode }) {
  return (
    <Dialog>
      <DialogTrigger className="grid place-items-center md:hidden" aria-label="Menu">
        <Menu />
      </DialogTrigger>
      <DialogContent>
        <div className="flex items-center justify-between">
          <DialogTitle>Menu</DialogTitle>
          <DialogClose aria-label="Close menu" className="grid place-items-center">
            <X />
          </DialogClose>
        </div>
        <nav className="grid gap-2 mt-2">{children}</nav>
      </DialogContent>
    </Dialog>
  );
}
