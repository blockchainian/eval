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
import { cancelRegistrationAction } from '@/features/registration/actions';
import { cn } from '@/utils/cn';

export function CancelRegistrationDialog() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCancelling, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setIsDialogOpen(nextOpen);
    if (nextOpen) {
      setErrorMessage(null);
    }
  }

  function handleConfirmCancellation() {
    setErrorMessage(null);

    startTransition(async () => {
      const actionResult = await cancelRegistrationAction();

      if (!actionResult.ok) {
        setErrorMessage(actionResult.error);
        return;
      }

      setIsDialogOpen(false);
    });
  }

  return (
    <Dialog open={isDialogOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger
        type="button"
        className="inline-flex items-center text-[#5c6168] underline decoration-[#5c6168]/50 underline-offset-2 transition-colors hover:text-[#131517] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#131517]/25 max-md:min-h-[44px] max-md:py-2 motion-reduce:transition-none"
      >
        canceling your registration
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <DialogTitle>Cancel Registration?</DialogTitle>
        <DialogDescription className="mt-1">
          Are you sure you want to cancel your registration? Your spot will be
          released and the host will be notified.
        </DialogDescription>

        {errorMessage ? (
          <p role="alert" className="mt-3 text-[13px] text-red-700">
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <DialogClose
            type="button"
            className={cn(
              buttonVariants({ variant: 'secondary' }),
              'max-md:min-h-[44px]',
            )}
          >
            Keep Registration
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            disabled={isCancelling}
            onClick={handleConfirmCancellation}
            className="max-md:min-h-[44px]"
          >
            {isCancelling ? 'Cancelling...' : 'Confirm Cancellation'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
