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
import { cancelRegistration } from '@/features/event/actions/event-actions';

export function CancelRegistrationDialog() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  function confirmCancel() {
    setError('');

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
      <DialogTrigger className="inline rounded-sm text-ink-secondary underline decoration-neutral-300 underline-offset-4 transition-colors hover:text-ink hover:decoration-neutral-500 max-md:py-3">
        canceling your registration
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Cancel registration?</DialogTitle>
        <DialogDescription className="mt-1">
          We will let the host know you can no longer attend. You can register again later.
        </DialogDescription>

        {error ? (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex justify-end gap-2">
          <DialogClose className="inline-flex h-11 items-center rounded-lg px-3.5 text-sm font-medium text-ink-secondary hover:bg-control md:h-9">
            Keep Registration
          </DialogClose>
          <Button
            variant="destructive"
            disabled={isPending}
            onClick={confirmCancel}
            className="h-11 md:h-9"
          >
            {isPending ? 'Canceling…' : 'Cancel Registration'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
