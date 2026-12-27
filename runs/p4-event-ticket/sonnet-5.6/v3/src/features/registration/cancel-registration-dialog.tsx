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
import { cancelRegistration } from '@/features/registration/registration-actions';

export function CancelRegistrationDialog() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCancelling, startCancellation] = useTransition();

  function handleConfirm() {
    startCancellation(async () => {
      const result = await cancelRegistration();
      setErrorMessage(result.ok ? null : result.error);
    });
  }

  return (
    <Dialog onOpenChange={() => setErrorMessage(null)}>
      <DialogTrigger className="cursor-pointer underline decoration-(--border-subtle) underline-offset-4 hover:text-(--text-primary) max-md:inline-flex max-md:min-h-11 max-md:items-center">
        canceling your registration
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Cancel registration?</DialogTitle>
        <DialogDescription className="mt-1">
          The host will be notified that you can no longer attend.
        </DialogDescription>

        {errorMessage && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {errorMessage}
          </p>
        )}

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <DialogClose render={<Button variant="secondary" size="lg" />}>
            Keep Registration
          </DialogClose>
          <Button variant="destructive" size="lg" disabled={isCancelling} onClick={handleConfirm}>
            Cancel Registration
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
