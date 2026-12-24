'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cancelRegistration } from '@/features/registration/actions';

export function CancelRegistrationDialog() {
  const [errorMessage, setErrorMessage] = useState('');
  const [isPending, startTransition] = useTransition();

  function confirmCancellation() {
    startTransition(async () => {
      const actionState = await cancelRegistration();
      setErrorMessage(actionState.status === 'error' ? actionState.message : '');
    });
  }

  return (
    <Dialog onOpenChange={() => setErrorMessage('')}>
      <DialogTrigger className="inline-flex min-h-11 min-w-11 items-center rounded-sm text-left underline decoration-line underline-offset-4 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:inline md:min-h-0 md:min-w-0">
        canceling your registration
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Cancel your registration?</DialogTitle>
        <DialogDescription className="mt-1">The host will be notified and your ticket will stop working.</DialogDescription>
        <p role="alert" className="mt-2 text-sm text-red-700">
          {errorMessage}
        </p>

        <div className="mt-2 flex justify-end gap-2">
          <DialogClose render={<Button variant="secondary" className="h-11 md:h-9" />}>Keep Registration</DialogClose>
          <Button variant="destructive" disabled={isPending} onClick={confirmCancellation} className="h-11 md:h-9">
            Cancel Registration
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
