'use client';

import { X } from 'lucide-react';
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
import { cancelRegistration } from '@/features/registration/actions';
import { cn } from '@/utils/cn';

interface CancelRegistrationDialogProps {
  eventSlug: string;
  eventTitle: string;
}

export function CancelRegistrationDialog({
  eventSlug,
  eventTitle,
}: CancelRegistrationDialogProps) {
  const [open, setOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConfirmCancel() {
    setErrorMessage(null);

    startTransition(async () => {
      const result = await cancelRegistration({ slug: eventSlug });

      if (!result.ok) {
        setErrorMessage(result.error ?? 'Could not cancel registration.');
        return;
      }

      setOpen(false);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);

        if (!nextOpen) {
          setErrorMessage(null);
        }
      }}
    >
      <DialogTrigger className="inline min-h-11 cursor-pointer font-medium text-[var(--text-primary)] underline decoration-neutral-400 underline-offset-4 transition-colors hover:decoration-[var(--text-primary)] md:min-h-0">
        canceling your registration
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),25rem)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <DialogTitle>Cancel Registration</DialogTitle>
            <DialogDescription>
              Are you sure you want to cancel your registration for {eventTitle}?
              Your ticket QR code will be deactivated until you register again.
            </DialogDescription>
          </div>

          <DialogClose
            aria-label="Close cancel registration dialog"
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'icon' }),
              'size-11 shrink-0 rounded-xl md:size-8 md:rounded-lg',
            )}
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        {errorMessage && (
          <p role="alert" className="mt-3 text-xs text-red-700">
            {errorMessage}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setOpen(false)}
            disabled={isPending}
            className="min-h-11 md:min-h-9"
          >
            Keep Registration
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirmCancel}
            disabled={isPending}
            className="min-h-11 md:min-h-9"
          >
            {isPending ? 'Canceling...' : 'Confirm Cancel'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
