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
  const [isCanceling, startCanceling] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handleConfirmCancellation() {
    startCanceling(async () => {
      const result = await cancelRegistration();
      setErrorMessage(result.ok ? null : result.message);
    });
  }

  return (
    <Dialog onOpenChange={() => setErrorMessage(null)}>
      <DialogTrigger className="cursor-pointer rounded-sm text-ink underline decoration-neutral-400 underline-offset-2 transition-colors outline-none hover:decoration-neutral-900 focus-visible:ring-2 focus-visible:ring-neutral-900/70 max-md:-my-3 max-md:py-3">
        canceling your registration
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Cancel registration?</DialogTitle>
        <DialogDescription className="mt-1.5">
          The host will be notified and your ticket will stop working. You can register again
          later.
        </DialogDescription>
        {errorMessage && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {errorMessage}
          </p>
        )}

        <div className="mt-5 grid gap-2">
          <Button
            variant="destructive"
            onClick={handleConfirmCancellation}
            disabled={isCanceling}
            focusableWhenDisabled
          >
            {isCanceling ? 'Canceling…' : 'Cancel Registration'}
          </Button>
          <DialogClose render={<Button variant="secondary" />}>Keep Registration</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
