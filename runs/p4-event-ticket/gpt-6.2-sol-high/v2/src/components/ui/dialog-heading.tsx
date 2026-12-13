'use client';

import { X } from 'lucide-react';
import { DialogClose, DialogDescription, DialogTitle } from '@/components/ui/dialog';

export function DialogHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div className="dialog-heading">
      <div>
        <DialogTitle>{title}</DialogTitle>
        {description && <DialogDescription>{description}</DialogDescription>}
      </div>
      <DialogClose className="icon-control" aria-label="Close dialog">
        <X size={18} aria-hidden="true" />
      </DialogClose>
    </div>
  );
}
