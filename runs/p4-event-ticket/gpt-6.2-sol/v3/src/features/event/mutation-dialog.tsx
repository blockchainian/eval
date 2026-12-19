'use client';

import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';

export const fieldClass =
  'block min-h-11 w-full rounded-lg border border-neutral-400 bg-white px-3 py-2 text-sm text-neutral-950';

export function MutationDialog({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
      <div className="mb-3 flex min-h-11 items-center justify-between gap-2">
        <DialogTitle className="text-lg">{title}</DialogTitle>
        <DialogClose render={<Button size="icon" variant="ghost" className="size-11" aria-label="Close dialog" />}>
          <X size={19} aria-hidden />
        </DialogClose>
      </div>
      {description && <DialogDescription className="mb-4">{description}</DialogDescription>}
      {children}
    </DialogContent>
  );
}

export function MutationError({ error, id }: { error: string; id?: string }) {
  return <p id={id} role="alert" className="mt-2 text-sm text-red-800">{error}</p>;
}
