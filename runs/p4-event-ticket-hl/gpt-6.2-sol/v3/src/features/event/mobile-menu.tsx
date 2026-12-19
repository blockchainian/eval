'use client';

import { Menu } from 'lucide-react';
import { useState } from 'react';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

export function MobileMenu({ links }: { links: { label: string; href: string }[] }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="mobile-menu icon-control" aria-label="Menu"><Menu size={22} /></DialogTrigger>
      <DialogContent className="action-dialog">
        <DialogTitle>Menu</DialogTitle>
        <nav className="menu-links" aria-label="Mobile navigation">
          {links.map(({ label, href }) => (
            <a key={label} href={href} onClick={() => setOpen(false)}>{label}</a>
          ))}
        </nav>
        <DialogClose className="dialog-button">Close</DialogClose>
      </DialogContent>
    </Dialog>
  );
}
