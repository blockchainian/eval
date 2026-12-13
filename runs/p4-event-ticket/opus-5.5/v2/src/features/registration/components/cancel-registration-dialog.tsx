'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { cancelRegistration } from '@/features/registration/actions';

export function CancelRegistrationDialog() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function confirmCancel() {
    setError(null);

    startTransition(async () => {
      const result = await cancelRegistration();
      if (result.ok) {
        setOpen(false);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="inline-flex items-center rounded font-medium text-ink underline decoration-neutral-400 underline-offset-[3px] transition-colors hover:decoration-ink max-md:min-h-11">
        canceling your registration
      </DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <DialogTitle>Cancel your registration?</DialogTitle>
        <DialogDescription className="mt-1.5">
          The host will be notified that you can no longer attend, and your ticket will stop
          working.
        </DialogDescription>
        {error ? (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {error}
          </p>
        ) : null}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <DialogClose className="inline-flex h-11 items-center justify-center rounded-lg bg-control px-3.5 text-sm font-medium text-ink transition-colors hover:bg-neutral-200 md:h-9">
            Keep Registration
          </DialogClose>
          <Button variant="destructive" onClick={confirmCancel} disabled={isPending}>
            {isPending ? 'Canceling…' : 'Cancel Registration'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
