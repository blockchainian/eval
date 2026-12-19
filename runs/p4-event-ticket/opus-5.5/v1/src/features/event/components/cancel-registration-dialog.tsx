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
import { cancelRegistrationAction } from '@/features/event/actions';

export function CancelRegistrationDialog() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    if (isPending) {
      return;
    }

    setOpen(nextOpen);
    setError(null);
  }

  function confirmCancel() {
    startTransition(async () => {
      const result = await cancelRegistrationAction();
      if (result.ok) {
        setOpen(false);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger className="rounded-sm font-medium text-ink underline decoration-ink/30 underline-offset-2 transition-colors outline-none hover:decoration-ink focus-visible:ring-2 focus-visible:ring-ink/20 max-md:py-3">
        canceling your registration
      </DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <DialogTitle>Cancel your registration?</DialogTitle>
        <DialogDescription className="mt-1.5">
          The host will be notified and your ticket will no longer be valid. You can register
          again later.
        </DialogDescription>
        {error ? (
          <p role="alert" className="mt-3 text-xs text-accent-event">
            {error}
          </p>
        ) : null}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <DialogClose
            disabled={isPending}
            render={<Button variant="ghost" className="max-md:h-11" />}
          >
            Keep Registration
          </DialogClose>
          <Button
            variant="destructive"
            onClick={confirmCancel}
            disabled={isPending}
            className="max-md:h-11"
          >
            {isPending ? 'Canceling…' : 'Cancel Registration'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
