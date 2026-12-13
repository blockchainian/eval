'use client';

import { X } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

export function Modal({
  trigger, title, description, closeLabel = 'Close dialog', children, className, triggerProps,
}: {
  trigger: ReactNode;
  title: string;
  description?: string;
  closeLabel?: string;
  children?: ReactNode;
  className?: string;
  triggerProps?: Omit<ComponentProps<typeof DialogTrigger>, 'children'>;
}) {
  return (
    <Dialog>
      <DialogTrigger {...triggerProps}>{trigger}</DialogTrigger>
      <DialogContent className={className}>
        <DialogClose className="quiet-icon modal-close" aria-label={closeLabel}><X size={18} /></DialogClose>
        <DialogTitle className="dialog-heading">{title}</DialogTitle>
        {description && <DialogDescription className="dialog-description">{description}</DialogDescription>}
        {children}
      </DialogContent>
    </Dialog>
  );
}
