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
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCanceling, startCanceling] = useTransition();

  function confirmCancellation() {
    startCanceling(async () => {
      const result = await cancelRegistration();
      setErrorMessage(result.ok ? null : result.error);
    });
  }

  return (
    <Dialog onOpenChange={() => setErrorMessage(null)}>
      <DialogTrigger className="cursor-pointer rounded font-medium text-[var(--text-primary)] underline underline-offset-2 max-md:inline-flex max-md:min-h-11 max-md:items-center">
        canceling your registration
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Cancel your registration?</DialogTitle>
        <DialogDescription className="mt-1">
          The host will be notified that you are no longer attending.
        </DialogDescription>

        {errorMessage && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {errorMessage}
          </p>
        )}

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <DialogClose render={<Button variant="ghost" className="max-md:h-11" />}>
            Keep Registration
          </DialogClose>
          <Button
            variant="destructive"
            className="max-md:h-11"
            disabled={isCanceling}
            onClick={confirmCancellation}
          >
            Cancel Registration
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
