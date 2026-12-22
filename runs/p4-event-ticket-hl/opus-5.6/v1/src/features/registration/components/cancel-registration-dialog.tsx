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
import { cancelRegistrationAction } from '@/features/registration/actions';

interface CancelRegistrationDialogProps {
  eventSlug: string;
}

export function CancelRegistrationDialog({ eventSlug }: CancelRegistrationDialogProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCanceling, startCancelTransition] = useTransition();

  function cancelRegistration() {
    setErrorMessage(null);

    startCancelTransition(async () => {
      const result = await cancelRegistrationAction(eventSlug);
      if (result.status === 'error') {
        setErrorMessage(result.errorMessage);
      }
    });
  }

  return (
    <Dialog>
      <DialogTrigger className="inline-flex min-h-11 items-center rounded-sm underline decoration-black/20 decoration-1 underline-offset-4 hover:text-primary lg:min-h-0">
        canceling your registration
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Cancel your registration?</DialogTitle>
        <DialogDescription className="mt-1">
          The host will be notified and your ticket will stop working.
        </DialogDescription>
        {errorMessage && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {errorMessage}
          </p>
        )}

        <div className="mt-4 grid gap-2">
          <Button
            variant="destructive"
            size="lg"
            disabled={isCanceling}
            onClick={cancelRegistration}
          >
            Cancel Registration
          </Button>
          <DialogClose render={<Button variant="soft" size="lg" />}>Keep Registration</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
