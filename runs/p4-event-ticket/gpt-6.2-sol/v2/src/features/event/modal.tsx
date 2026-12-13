'use client';

import { X } from 'lucide-react';
import type { ReactElement, ReactNode } from 'react';
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';

type ModalProps = {
  trigger: ReactElement;
  title: string;
  description?: string;
  children?: ReactNode;
  className?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export function Modal({ trigger, title, description, children, className, open, onOpenChange }: ModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger render={trigger} />
      <DialogContent className={`event-modal ${className ?? ''}`}>
        <header className="modal-heading">
          <DialogTitle>{title}</DialogTitle>
          <DialogClose className="icon-control modal-close" aria-label="Close"><X size={19} /></DialogClose>
        </header>
        {description && <DialogDescription className="modal-description">{description}</DialogDescription>}
        {children}
      </DialogContent>
    </Dialog>
  );
}
