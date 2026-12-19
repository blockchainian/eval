'use client';

import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog';

export function Popup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <DialogContent>
      <div className="mb-4 flex items-center justify-between gap-2">
        <DialogTitle>{title}</DialogTitle>
        <DialogClose
          aria-label="Close"
          className="grid size-11 place-items-center rounded-full hover:bg-neutral-100"
        >
          <X size={19} />
        </DialogClose>
      </div>
      {children}
    </DialogContent>
  );
}
