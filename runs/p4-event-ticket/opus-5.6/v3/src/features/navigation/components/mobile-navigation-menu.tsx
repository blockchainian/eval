'use client';

import { Menu, X } from 'lucide-react';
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
import { cn } from '@/utils/cn';
import { CREATE_EVENT_LINK, PRIMARY_NAVIGATION_LINKS } from './navigation-links';

const MENU_ICON_BUTTON_CLASS_NAME = cn(
  buttonVariants({ variant: 'ghost', size: 'icon' }),
  'size-11 text-icon-muted',
);

interface MobileNavigationMenuProps {
  clockDisplay: string;
}

export function MobileNavigationMenu({ clockDisplay }: MobileNavigationMenuProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  function closeMenu() {
    setIsMenuOpen(false);
  }

  return (
    <Dialog open={isMenuOpen} onOpenChange={setIsMenuOpen}>
      <DialogTrigger
        aria-label="Open menu"
        className={cn(MENU_ICON_BUTTON_CLASS_NAME, 'md:hidden')}
      >
        <Menu aria-hidden className="size-5" />
      </DialogTrigger>

      <DialogContent>
        <div className="flex items-center justify-between">
          <DialogTitle>Menu</DialogTitle>

          <DialogClose aria-label="Close menu" className={MENU_ICON_BUTTON_CLASS_NAME}>
            <X aria-hidden className="size-5" />
          </DialogClose>
        </div>

        <nav aria-label="Primary" className="mt-3 flex flex-col gap-2">
          {PRIMARY_NAVIGATION_LINKS.map(({ label, href, Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={closeMenu}
              className={cn(
                buttonVariants({ variant: 'ghost' }),
                'h-11 justify-start text-tertiary',
              )}
            >
              <Icon className="text-icon-muted" />
              {label}
            </Link>
          ))}

          <Link
            href={CREATE_EVENT_LINK.href}
            onClick={closeMenu}
            className={cn(buttonVariants({ variant: 'soft' }), 'h-11')}
          >
            {CREATE_EVENT_LINK.label}
          </Link>
        </nav>

        <p className="mt-4 text-center text-sm text-tertiary">{clockDisplay}</p>
      </DialogContent>
    </Dialog>
  );
}
