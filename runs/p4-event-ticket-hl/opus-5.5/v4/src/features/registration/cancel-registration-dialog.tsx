'use client';

import { useState, useTransition } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { cancelRegistration } from '@/features/registration/actions';

interface CancelRegistrationDialogProps {
  triggerClassName: string;
}

export function CancelRegistrationDialog({ triggerClassName }: CancelRegistrationDialogProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConfirm() {
    setError(null);

    startTransition(async () => {
      const result = await cancelRegistration();

      if (result.status === 'error') {
        setError(result.message);
        return;
      }

      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={triggerClassName}>canceling your registration</DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),24rem)] p-6">
        <DialogTitle className="text-lg">Cancel Registration?</DialogTitle>
        <DialogDescription className="mt-1 text-[var(--text-secondary)]">
          The host will be notified and your ticket will no longer be valid. You can register
          again later if spots are available.
        </DialogDescription>
        {error ? (
          <p role="alert" className="mt-3 text-sm text-[var(--text-danger)]">
            {error}
          </p>
        ) : null}
        <div className="mt-6 flex justify-end gap-2">
          <DialogClose className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
            Keep Registration
          </DialogClose>
          <Button variant="destructive" size="lg" disabled={isPending} onClick={handleConfirm}>
            {isPending ? 'Canceling…' : 'Cancel Registration'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
