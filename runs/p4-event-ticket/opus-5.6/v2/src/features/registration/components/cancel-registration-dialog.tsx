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
  eventTitle: string;
  eventSlug: string;
}

export function CancelRegistrationDialog({ eventTitle, eventSlug }: CancelRegistrationDialogProps) {
  const [errorMessage, setErrorMessage] = useState<string>();
  const [isPending, startTransition] = useTransition();

  // On success the refreshed page replaces the card that owns this dialog.
  function cancelRegistration() {
    startTransition(async () => {
      const cancellationResult = await cancelRegistrationAction(eventSlug);

      startTransition(() => {
        setErrorMessage(cancellationResult.errorMessage);
      });
    });
  }

  return (
    <Dialog>
      <DialogTrigger className="cursor-pointer rounded-xs underline decoration-neutral-300 underline-offset-4 outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-neutral-900/60 max-md:min-h-11">
        canceling your registration
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Cancel your registration?</DialogTitle>
        <DialogDescription className="mt-1">
          The host will be notified that you can no longer attend {eventTitle}.
        </DialogDescription>

        {errorMessage && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {errorMessage}
          </p>
        )}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <DialogClose render={<Button variant="secondary" />}>Keep Registration</DialogClose>
          <Button variant="destructive" disabled={isPending} onClick={cancelRegistration}>
            Cancel Registration
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
