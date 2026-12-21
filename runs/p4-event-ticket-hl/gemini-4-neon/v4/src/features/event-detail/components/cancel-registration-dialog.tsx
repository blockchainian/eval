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
import { cancelRegistrationAction } from '@/features/event-detail/actions';

interface CancelRegistrationDialogProps {
  eventTitle: string;
}

export function CancelRegistrationDialog({
  eventTitle,
}: CancelRegistrationDialogProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConfirmCancel() {
    setError(null);
    startTransition(async () => {
      const result = await cancelRegistrationAction();
      if (!result.ok) {
        setError(result.error ?? 'Unable to cancel registration.');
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
            className="inline-flex min-h-11 items-center underline decoration-[#555a61]/45 underline-offset-[3px] transition-colors hover:text-[var(--text-primary)] hover:decoration-[#131517] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 md:inline md:min-h-0"
          />
        }
      >
        canceling your registration
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),25rem)]">
        <DialogTitle>Cancel Registration?</DialogTitle>
        <DialogDescription className="mt-1.5">
          Are you sure you want to cancel your spot for {eventTitle}? The host
          will be notified and your ticket QR code will be deactivated.
        </DialogDescription>

        {error ? (
          <p role="alert" className="mt-3 text-xs font-medium text-red-700">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2">
          <DialogClose
            render={
              <Button
                type="button"
                variant="secondary"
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
