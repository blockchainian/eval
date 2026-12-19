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
import {
  cancelRegistrationAction,
  restoreRegistrationAction,
} from '@/features/event-detail/actions';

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
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) {
          setError(null);
        }
      }}
    >
      <DialogTrigger
        render={
          <button
            type="button"
            className="inline-flex min-h-11 items-center font-medium text-[#5c6168] underline decoration-black/25 underline-offset-2 transition-colors hover:text-[#131517] hover:decoration-black/60 md:inline md:min-h-0"
          />
        }
      >
        canceling your registration
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)] p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>Cancel Registration</DialogTitle>
            <DialogDescription className="mt-1">
              Are you sure you want to cancel your spot for {eventTitle}? The host
              will be notified and your ticket QR code will be deactivated.
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                aria-label="Close cancel registration dialog"
                className="min-h-11 min-w-11 rounded-lg p-0 text-[#5c6168] md:size-8 md:min-h-0 md:min-w-0"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        {error ? (
          <p role="alert" className="mt-3 text-xs text-red-700">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2">
          <DialogClose
            render={
              <Button
                type="button"
                variant="secondary"
                className="min-h-11 md:h-9 md:min-h-0"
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
            className="min-h-11 md:h-9 md:min-h-0"
          >
            {isPending ? 'Canceling...' : 'Confirm Cancel'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function RestoreRegistrationButton() {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRestore() {
    setError(null);

    startTransition(async () => {
      const result = await restoreRegistrationAction();
      if (!result.ok) {
        setError(result.error ?? 'Unable to restore registration.');
      }
    });
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        disabled={isPending}
        onClick={handleRestore}
        className="min-h-11 rounded-[10px] bg-[#131517] px-4 text-[13.5px] font-medium text-white hover:bg-neutral-800 md:h-9 md:min-h-0"
      >
        {isPending ? 'Registering...' : 'Register Again'}
      </Button>
      {error ? (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
