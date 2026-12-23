'use client';

import { useState, useTransition } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { changeRegistration } from './actions';

export function CancelRegistration() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function cancel() {
    startTransition(async () => {
      const failure = await changeRegistration('cancelled');
      setError(failure);
    });
  }

  return (
    <p className="text-[13px]">
      No longer able to attend? Notify the host by{' '}
      <Dialog>
        <DialogTrigger className="font-medium underline underline-offset-2 transition-colors hover:text-black max-md:min-h-11">
          canceling your registration
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>Cancel registration?</DialogTitle>
          <DialogDescription className="my-4">
            Your ticket will be canceled and the host will be notified.
          </DialogDescription>
          {error && <p role="alert" className="mb-3 text-sm text-red-700">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose className={buttonVariants({ variant: 'ghost', className: 'h-11' })}>Keep ticket</DialogClose>
            <Button className="h-11" variant="destructive" disabled={pending} onClick={cancel}>
              Cancel Registration
            </Button>
          </div>
        </DialogContent>
      </Dialog>.
    </p>
  );
}

export function RegisterAgain() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function restore() {
    startTransition(async () => {
      const failure = await changeRegistration('going');
      setError(failure);
    });
  }

  return (
    <>
      <Button className="max-md:h-11" disabled={pending} onClick={restore}>Register Again</Button>
      {error && <p role="alert" className="mt-2 text-red-700">{error}</p>}
    </>
  );
}
