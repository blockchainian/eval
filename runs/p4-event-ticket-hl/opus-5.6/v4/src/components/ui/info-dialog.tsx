'use client';

import type { ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { cn } from '@/utils/cn';

interface InfoDialogProps {
  title: string;
  description: string;
  triggerLabel?: string;
  triggerClassName?: string;
  children: ReactNode;
}

export function InfoDialog({
  title,
  description,
  triggerLabel,
  triggerClassName,
  children,
}: InfoDialogProps) {
  return (
    <Dialog>
      <DialogTrigger aria-label={triggerLabel} className={triggerClassName}>
        {children}
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="mt-1">{description}</DialogDescription>
        <DialogClose
          className={cn(buttonVariants({ variant: 'secondary', size: 'lg' }), 'mt-4 w-full')}
        >
          Close
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
