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

export function CancelRegistrationDialog({ eventSlug }: { eventSlug: string }) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCancelling, startCancelling] = useTransition();

  // On success the refreshed page replaces this dialog with the cancelled state.
  function confirmCancellation() {
    setErrorMessage(null);

    startCancelling(async () => {
      try {
        const cancelResult = await cancelRegistration(eventSlug);
        if (cancelResult.status === 'error') {
          setErrorMessage(cancelResult.message);
        }
      } catch {
        setErrorMessage('Unable to cancel your registration.');
      }
    });
  }

  return (
    <Dialog>
      <DialogTrigger className="cursor-pointer rounded underline decoration-primary/20 decoration-1 underline-offset-4 outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/70 max-md:-my-2.5 max-md:min-h-11">
        canceling your registration
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Cancel Registration?</DialogTitle>
        <DialogDescription className="mt-1">
          The host will be notified that you can no longer attend. You can register again
          later.
        </DialogDescription>

        {errorMessage ? (
          <p role="alert" className="mt-3 text-sm text-danger">
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-5 flex flex-col gap-2">
          <DialogClose render={<Button variant="secondary" size="lg" />}>
            Keep Registration
          </DialogClose>
          <Button
            variant="destructive"
            size="lg"
            disabled={isCancelling}
            onClick={confirmCancellation}
          >
            Cancel Registration
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
