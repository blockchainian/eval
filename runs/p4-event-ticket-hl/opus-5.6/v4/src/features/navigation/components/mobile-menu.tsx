'use client';

import { Menu } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { NAVIGATION_LINKS } from '@/features/navigation/navigation-links';
import { cn } from '@/utils/cn';

export function MobileMenu({ clockDisplay }: { clockDisplay: string }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger
        aria-label="Open menu"
        className="flex size-11 cursor-pointer items-center justify-center rounded-lg text-[var(--text-secondary)] md:hidden"
      >
        <Menu aria-hidden="true" className="size-5" />
      </DialogTrigger>

      <DialogContent className="top-4 translate-y-0 md:hidden">
        <div className="flex items-baseline justify-between">
          <DialogTitle>Menu</DialogTitle>
          <span className="text-sm text-[var(--text-secondary)]">{clockDisplay}</span>
        </div>

        <nav aria-label="Mobile" className="mt-3 flex flex-col gap-2">
          {NAVIGATION_LINKS.map(({ label, href, icon: NavigationIcon }) => (
            <Link
              key={label}
              href={href}
              onClick={() => setIsOpen(false)}
              className="flex h-11 items-center gap-3 rounded-lg px-3 font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-control)]"
            >
              <NavigationIcon aria-hidden="true" className="size-4" />
              {label}
            </Link>
          ))}
        </nav>

        <DialogClose
          className={cn(buttonVariants({ variant: 'secondary', size: 'lg' }), 'mt-3 w-full')}
        >
          Close
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
