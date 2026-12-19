'use client';

import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import styles from './registration.module.css';

export function RegistrationDialog({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <DialogContent className={styles.dialog}>
      <div className={styles.dialogHeader}>
        <DialogTitle className="text-lg">{title}</DialogTitle>
        <DialogClose
          className={buttonVariants({ variant: 'ghost', size: 'icon', className: styles.iconButton })}
          aria-label="Close"
        >
          <X size={18} aria-hidden="true" />
        </DialogClose>
      </div>
      {description && <DialogDescription className={styles.dialogDescription}>{description}</DialogDescription>}
      {children}
    </DialogContent>
  );
}
