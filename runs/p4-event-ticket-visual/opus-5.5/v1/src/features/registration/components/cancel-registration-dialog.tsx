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
import { changeRegistrationAction } from '@/features/registration/actions';

export function CancelRegistrationDialog({ eventTitle }: { eventTitle: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function confirmCancel() {
    startTransition(async () => {
      const result = await changeRegistrationAction('cancel');
      if (result.status === 'error') {
        setError(result.message);
        return;
      }

      setOpen(false);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setError(null);
      }}
    >
      <DialogTrigger className="inline-flex min-h-11 items-center rounded-sm text-ink-secondary underline decoration-ink/20 underline-offset-[5px] outline-none hover:text-ink hover:decoration-ink/50 focus-visible:ring-2 focus-visible:ring-ink/25 md:min-h-0">
        canceling your registration
      </DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <DialogTitle>Cancel your registration?</DialogTitle>
            <DialogDescription className="text-ink-secondary">
              The host of {eventTitle} will be notified that you can no longer attend. You can
              register again later.
            </DialogDescription>
          </div>
          {error ? (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose render={<Button variant="secondary" />}>Keep Registration</DialogClose>
            <Button variant="destructive" disabled={isPending} onClick={confirmCancel}>
              {isPending ? 'Canceling…' : 'Cancel Registration'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
