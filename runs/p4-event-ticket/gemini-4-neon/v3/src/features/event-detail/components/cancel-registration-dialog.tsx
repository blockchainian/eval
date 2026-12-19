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

  function handleConfirm() {
    setError(null);
    startTransition(async () => {
      const result = await cancelRegistrationAction();
      if (!result.ok) {
        setError(result.error);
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
            className="inline font-medium text-[var(--text-primary)] underline decoration-neutral-400 underline-offset-2 transition-colors hover:text-[var(--accent-event)] hover:decoration-[var(--accent-event)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 rounded"
          />
        }
      >
        canceling your registration
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)] p-6">
        <DialogTitle>Cancel Registration?</DialogTitle>
        <DialogDescription className="mt-1">
          Are you sure you want to cancel your spot for {eventTitle}? The host
          will be notified and your ticket will be invalidated.
        </DialogDescription>

        {error ? (
          <p role="alert" className="mt-3 text-xs font-medium text-red-700">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2">
          <DialogClose
            render={
              <Button type="button" variant="secondary" className="min-h-11 md:min-h-9" />
            }
          >
            Keep Spot
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={handleConfirm}
            className="min-h-11 md:min-h-9"
          >
            {isPending ? 'Canceling...' : 'Confirm Cancellation'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
