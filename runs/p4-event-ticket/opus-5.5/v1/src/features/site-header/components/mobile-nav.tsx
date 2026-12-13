'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { Menu, Plus } from 'lucide-react';
import {
  Dialog,
  DialogBackdrop,
  DialogCloseButton,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { createEventNote, navItems } from '@/features/site-header/components/nav-items';

export function MobileNav({ clockDisplay }: { clockDisplay: string }) {
  return (
    <Dialog>
      <DialogTrigger
        aria-label="Open menu"
        className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-ink-secondary transition-colors outline-none hover:bg-ink/5 hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/30 md:hidden"
      >
        <Menu aria-hidden className="size-5" />
      </DialogTrigger>
      <DialogPortal>
        <DialogBackdrop />
        <BaseDialog.Popup className="fixed inset-x-0 top-0 z-50 rounded-b-2xl bg-elevated px-4 pt-3 pb-5 text-ink shadow-[0_24px_48px_-16px_rgba(19,21,23,0.25)] outline-none transition-[opacity,translate] duration-200 ease-out data-[ending-style]:-translate-y-3 data-[ending-style]:opacity-0 data-[starting-style]:-translate-y-3 data-[starting-style]:opacity-0">
          <div className="flex h-11 items-center">
            <DialogTitle className="px-2 text-sm font-semibold">Menu</DialogTitle>
          </div>
          <DialogCloseButton label="Close menu" className="top-3 right-3" />
          <nav aria-label="Primary" className="mt-2">
            <ul className="flex flex-col">
              {navItems.map((item) => (
                <li key={item.label}>
                  {item.href ? (
                    <Link
                      href={item.href}
                      aria-current="page"
                      className="flex min-h-12 items-center gap-3 rounded-lg px-2 text-[15px] font-medium text-ink outline-none hover:bg-ink/5 focus-visible:ring-2 focus-visible:ring-ink/30"
                    >
                      <item.icon aria-hidden className="size-[18px]" />
                      {item.label}
                    </Link>
                  ) : (
                    <MobileNavPlaceholder label={item.label} icon={<item.icon aria-hidden className="size-[18px]" />} />
                  )}
                </li>
              ))}
              <li>
                <MobileNavPlaceholder
                  label="Create Event"
                  note={createEventNote}
                  icon={<Plus aria-hidden className="size-[18px]" />}
                />
              </li>
            </ul>
          </nav>
          <p className="mt-3 flex items-center justify-between border-t border-hairline px-2 pt-4 text-sm text-ink-secondary">
            <span>Your local time</span>
            <span className="tabular-nums">{clockDisplay}</span>
          </p>
        </BaseDialog.Popup>
      </DialogPortal>
    </Dialog>
  );
}

function MobileNavPlaceholder({
  label,
  icon,
  note,
}: {
  label: string;
  icon: ReactNode;
  note?: string;
}) {
  return (
    <div
      aria-disabled="true"
      title={note}
      className="flex min-h-12 items-center gap-3 px-2 text-[15px] font-medium text-ink-secondary"
    >
      {icon}
      {label}
      <span className="ml-auto rounded-full bg-control px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
        Soon
      </span>
    </div>
  );
}
