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
import { updateRegistrationStatusAction } from '@/features/registration/actions';
import { settleAction } from '@/lib/actions/settle-action';

export function CancelRegistrationDialog() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // On success the refreshed card replaces this dialog, so only failures need handling.
  function cancelRegistration() {
    startTransition(async () => {
      const result = await settleAction(updateRegistrationStatusAction('cancelled'));
      setErrorMessage(result.status === 'error' ? result.message : null);
    });
  }

  return (
    <Dialog>
      <DialogTrigger className="inline-flex min-h-11 cursor-pointer items-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-primary md:inline md:min-h-0">
        <span className="border-b border-[#c9cbcf] hover:border-current">
          canceling your registration
        </span>
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Cancel registration?</DialogTitle>
        <DialogDescription className="mt-1.5">
          We’ll let the host know you can’t make it, and your ticket will stop working.
        </DialogDescription>
        {errorMessage && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {errorMessage}
          </p>
        )}

        <div className="mt-5 grid gap-2">
          <Button
            variant="destructive"
            size="lg"
            disabled={isPending}
            onClick={cancelRegistration}
          >
            Cancel Registration
          </Button>
          <DialogClose render={<Button variant="secondary" size="lg" />}>
            Keep Registration
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
