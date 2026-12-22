'use client';

import { useState, useTransition } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { ErrorMessage } from '@/components/ui/text-field';
import { cancelRegistrationAction } from '@/features/registration/actions';

export function CancelRegistrationDialog({ eventSlug }: { eventSlug: string }) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function cancelRegistration() {
    setErrorMessage(null);

    // On success the refreshed card no longer renders this dialog, so it needs no explicit close.
    startTransition(async () => {
      const result = await cancelRegistrationAction(eventSlug);
      if (!result.ok) {
        setErrorMessage(result.errorMessage);
      }
    });
  }

  return (
    <Dialog onOpenChange={() => setErrorMessage(null)}>
      <DialogTrigger className="cursor-pointer rounded-sm font-medium text-ink underline decoration-neutral-400 underline-offset-3 transition-colors hover:decoration-ink focus-ring inline-tap-target">
        canceling your registration
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Cancel Registration?</DialogTitle>
        <DialogDescription className="mt-1">
          The host will be notified and your ticket will stop working. You can register again
          later.
        </DialogDescription>

        {errorMessage && (
          <div className="mt-3">
            <ErrorMessage>{errorMessage}</ErrorMessage>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-2">
          <DialogClose className={buttonVariants({ variant: 'secondary' })}>Keep It</DialogClose>
          <Button variant="destructive" disabled={isPending} onClick={cancelRegistration}>
            {isPending ? 'Canceling…' : 'Cancel Registration'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
