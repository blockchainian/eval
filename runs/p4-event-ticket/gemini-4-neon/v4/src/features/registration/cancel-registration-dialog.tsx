'use client';

import { X } from 'lucide-react';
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

export function CancelRegistrationDialog({
  eventSlug,
}: CancelRegistrationDialogProps) {
  const [open, setOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConfirmCancel() {
    setErrorMessage(null);

    startTransition(async () => {
      const result = await cancelRegistrationAction({ slug: eventSlug });

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <button
            type="button"
            className="inline font-medium text-[var(--text-primary)] underline decoration-neutral-400 underline-offset-[3px] transition-colors hover:decoration-neutral-900"
          />
        }
      >
        canceling your registration
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>Cancel Registration</DialogTitle>
            <DialogDescription className="mt-1">
              Are you sure you want to cancel your registration? Your spot will
              be released and the host will be notified.
            </DialogDescription>
          </div>

          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close cancel registration dialog"
                className="min-h-11 min-w-11 shrink-0 rounded-full md:min-h-8 md:min-w-8 md:size-8"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        {errorMessage ? (
          <p role="alert" className="mt-3 text-xs font-medium text-red-700">
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2">
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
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
            onClick={handleConfirmCancel}
            className="min-h-11 md:min-h-9"
          >
            {isPending ? 'Canceling...' : 'Confirm Cancellation'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
