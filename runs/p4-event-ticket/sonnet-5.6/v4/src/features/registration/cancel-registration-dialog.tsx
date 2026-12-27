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
import { cancelRegistration } from './actions';

export function CancelRegistrationDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function changeOpen(nextIsOpen: boolean) {
    setIsOpen(nextIsOpen);
    setErrorMessage(null);
  }

  // A successful cancellation revalidates the page, which unmounts this dialog.
  function confirmCancellation() {
    setErrorMessage(null);
    startTransition(async () => {
      const actionResult = await cancelRegistration();
      if (!actionResult.ok) {
        setErrorMessage(actionResult.error);
      }
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={changeOpen}>
      <DialogTrigger className="cursor-pointer rounded-sm underline decoration-subtle underline-offset-4 outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-neutral-900/40 max-md:inline-flex max-md:min-h-11 max-md:items-center">
        canceling your registration
      </DialogTrigger>

      <DialogContent>
        <div className="flex flex-col gap-3">
          <DialogTitle>Cancel your registration?</DialogTitle>
          <DialogDescription>The host will be notified that you can no longer attend.</DialogDescription>

          {errorMessage && (
            <p role="alert" className="text-sm text-red-700">
              {errorMessage}
            </p>
          )}

          {/* Actions */}
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose render={<Button variant="secondary" className="max-md:h-11" />}>
              Keep My Spot
            </DialogClose>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={confirmCancellation}
              className="max-md:h-11"
            >
              Cancel Registration
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
