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
import { cancelRegistration } from './registration-actions';

export function CancelRegistrationDialog({ eventSlug }: { eventSlug: string }) {
  const [cancellationError, setCancellationError] = useState<string | null>(null);
  const [isCancelling, startCancellation] = useTransition();

  // On success the refreshed card replaces this dialog with the cancelled state.
  function confirmCancellation() {
    setCancellationError(null);
    startCancellation(async () => {
      const cancellationResult = await cancelRegistration(eventSlug);
      if (!cancellationResult.ok) {
        setCancellationError(cancellationResult.error);
      }
    });
  }

  return (
    <Dialog>
      <DialogTrigger className="inline-flex cursor-pointer items-center rounded-sm outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-neutral-900 max-md:min-h-11">
        <span className="border-b border-neutral-300">canceling your registration</span>
      </DialogTrigger>

      <DialogContent className="flex flex-col gap-3">
        <DialogTitle>Cancel registration?</DialogTitle>
        <DialogDescription>
          The host will be notified and your ticket will no longer be valid.
        </DialogDescription>

        {cancellationError && (
          <p role="alert" className="text-sm text-red-700">
            {cancellationError}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <DialogClose render={<Button variant="secondary" className="max-md:h-11" />}>
            Keep my spot
          </DialogClose>
          <Button
            variant="destructive"
            disabled={isCancelling}
            onClick={confirmCancellation}
            className="max-md:h-11"
          >
            Cancel registration
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
