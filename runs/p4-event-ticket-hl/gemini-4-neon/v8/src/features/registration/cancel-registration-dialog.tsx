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
import { cancelRegistrationAction } from '@/features/registration/registration-actions';

export function CancelRegistrationDialog() {
  const [open, setOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setErrorMessage(null);
    }
  }

  function handleConfirmCancellation() {
    setErrorMessage(null);

    startTransition(async () => {
      const result = await cancelRegistrationAction();
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger className="cursor-pointer rounded-sm text-[#5c6168] underline decoration-neutral-400 underline-offset-2 transition-colors outline-none hover:text-[#131517] focus-visible:ring-2 focus-visible:ring-neutral-900/20">
        canceling your registration
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <DialogTitle className="text-[16px] font-semibold text-[#131517]">
          Cancel Registration
        </DialogTitle>
        <DialogDescription className="mt-1.5 text-[13.5px] leading-relaxed text-[#5c6168]">
          Are you sure you want to cancel your registration? Your spot will be
          released.
        </DialogDescription>

        {errorMessage ? (
          <p role="alert" className="mt-3 text-[13px] font-medium text-red-700">
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <DialogClose
            render={
              <Button
                type="button"
                variant="outline"
                className="min-h-11 md:min-h-9"
              />
            }
          >
            Keep Registration
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={handleConfirmCancellation}
            className="min-h-11 md:min-h-9"
          >
            {isPending ? 'Canceling...' : 'Confirm Cancellation'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
