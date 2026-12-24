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
import { cancelRegistration } from '@/features/registration/actions/registration-status';

export function CancelRegistrationDialog() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function confirmCancellation() {
    setErrorMessage(null);

    startTransition(async () => {
      try {
        const result = await cancelRegistration();

        if (result.status === 'error') {
          setErrorMessage(result.message);
        }
      } catch {
        setErrorMessage('Could not cancel your registration. Please try again.');
      }
    });
  }

  return (
    <Dialog onOpenChange={() => setErrorMessage(null)}>
      <DialogTrigger className="cursor-pointer underline decoration-[#d3d5d8] underline-offset-[5px] hover:text-[var(--text-primary)] max-md:-my-3 max-md:inline-block max-md:py-3">
        canceling your registration
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Cancel Registration?</DialogTitle>
        <DialogDescription className="mt-1">
          The host will be notified and your ticket will no longer be valid.
        </DialogDescription>

        {errorMessage && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {errorMessage}
          </p>
        )}

        <div className="mt-4 flex flex-col gap-2">
          <Button
            variant="destructive"
            size="lg"
            disabled={isPending}
            onClick={confirmCancellation}
          >
            Cancel Registration
          </Button>
          <DialogClose className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
            Keep Registration
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
