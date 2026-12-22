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
import { cancelRegistration } from '@/features/registration/actions/cancel-registration';
import { focusRegistrationHeading } from '@/features/registration/registration-heading';

export function CancelRegistrationDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function changeOpen(nextIsOpen: boolean) {
    setIsOpen(nextIsOpen);
    setErrorMessage(null);
  }

  function confirmCancellation() {
    setErrorMessage(null);

    startTransition(async () => {
      const result = await cancelRegistration();

      if (result.status === 'error') {
        setErrorMessage(result.message);
        return;
      }

      setIsOpen(false);
      focusRegistrationHeading();
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={changeOpen}>
      <DialogTrigger className="cursor-pointer rounded-sm font-medium text-primary underline decoration-neutral-400 underline-offset-2 transition-colors hover:decoration-neutral-900 max-md:-my-3 max-md:min-h-11">
        canceling your registration
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Cancel Registration?</DialogTitle>
        <DialogDescription className="mt-1">
          We will let the host know you can no longer attend. You can register again later.
        </DialogDescription>

        {errorMessage && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {errorMessage}
          </p>
        )}

        <div className="mt-5 flex flex-col gap-2">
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
