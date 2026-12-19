'use client';

import { Menu, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';

const iconStyle = buttonVariants({ variant: 'ghost', size: 'icon', className: 'size-11 md:size-9' });

function DialogHeading({ label }: { label: string }) {
  return (
    <div className="mb-2 flex items-center justify-between">
      <DialogTitle>{label}</DialogTitle>
      <DialogClose aria-label="Close" className={iconStyle}><X size={18} /></DialogClose>
    </div>
  );
}

export function NavDialog({ label, icon, className, children }: {
  label: string;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Dialog>
      <DialogTrigger aria-label={label} className={className ?? iconStyle}>{icon ?? label}</DialogTrigger>
      <DialogContent>
        <DialogHeading label={label} />
        <DialogDescription>{children}</DialogDescription>
      </DialogContent>
    </Dialog>
  );
}

export function MobileMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger aria-expanded={open} aria-label="Menu" className={`${iconStyle} md:hidden`}>
        <Menu size={21} />
      </DialogTrigger>
      <DialogContent>
        <DialogHeading label="Menu" />
        <nav
          aria-label="Secondary"
          className="flex flex-col gap-2"
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest('a')) {
              setOpen(false);
            }
          }}
        >
          {children}
        </nav>
      </DialogContent>
    </Dialog>
  );
}
