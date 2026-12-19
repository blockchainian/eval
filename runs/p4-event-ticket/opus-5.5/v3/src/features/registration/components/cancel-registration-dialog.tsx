'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogTrigger,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { setRegistrationStatus } from '@/features/registration/actions';

export function CancelRegistrationDialog() {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleConfirm() {
    startTransition(async () => {
      const result = await setRegistrationStatus('cancelled');
      if (result.status === 'error') {
        setError(result.message);
        return;
      }

      setOpen(false);
    });
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        setError(null);
      }}
    >
      <AlertDialogTrigger className="font-medium text-ink underline decoration-ink-tertiary underline-offset-2 transition-colors hover:decoration-ink max-md:inline-flex max-md:min-h-11 max-md:items-center">
        canceling your registration
      </AlertDialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <DialogTitle>Cancel registration?</DialogTitle>
        <DialogDescription className="mt-1">
          The host will be notified and your ticket will no longer be valid.
        </DialogDescription>
        {error ? (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {error}
          </p>
        ) : null}
        <div className="mt-5 flex justify-end gap-2 max-md:gap-3">
          <DialogClose className="inline-flex h-9 items-center justify-center rounded-lg px-3.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-control hover:text-ink max-md:h-11">
            Keep Registration
          </DialogClose>
          <Button variant="destructive" onClick={handleConfirm} disabled={isPending} className="max-md:h-11">
            {isPending ? 'Canceling…' : 'Cancel Registration'}
          </Button>
        </div>
      </DialogContent>
    </AlertDialog>
  );
}
