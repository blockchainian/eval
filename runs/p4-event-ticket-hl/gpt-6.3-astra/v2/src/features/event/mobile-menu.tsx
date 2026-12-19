'use client';

import { Menu, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogTrigger, DialogClose } from '@/components/ui/dialog';

export function MobileMenu({ children }: { children: ReactNode }) {
  return (
    <Dialog>
      <DialogTrigger className="md:hidden grid place-items-center" aria-label="Menu">
        <Menu />
      </DialogTrigger>
      <DialogContent>
        <div className="flex items-center justify-between">
          <DialogTitle>Menu</DialogTitle>
          <DialogClose aria-label="Close menu" className="grid place-items-center"><X /></DialogClose>
        </div>
        <div className="mobile-links">{children}</div>
      </DialogContent>
    </Dialog>
  );
}
