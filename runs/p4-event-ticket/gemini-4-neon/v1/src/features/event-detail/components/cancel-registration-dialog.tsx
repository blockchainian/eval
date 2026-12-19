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
import { cancelRegistrationAction } from '@/features/event-detail/actions';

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
      const result = await cancelRegistrationAction(eventSlug);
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
            className="inline font-medium text-[var(--text-primary)] underline decoration-neutral-400 underline-offset-4 transition-colors hover:decoration-neutral-900 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
          />
        }
      >
        canceling your registration
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),23rem)] p-5">
        <div className="flex items-center justify-between gap-2">
          <DialogTitle>Cancel Registration</DialogTitle>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close cancel registration dialog"
                className="size-11 rounded-full md:size-8"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <DialogDescription className="mt-2">
          Are you sure you want to cancel your spot for {eventTitle}? You can
          register again later if spots remain available.
        </DialogDescription>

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
                variant="secondary"
                disabled={isPending}
                className="min-h-11 md:min-h-0"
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
            className="min-h-11 md:min-h-0"
          >
            {isPending ? 'Canceling...' : 'Confirm Cancel'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
