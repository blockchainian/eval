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
import {
  cancelRegistrationAction,
  restoreRegistrationAction,
} from '@/features/event-detail/actions';

interface CancelRegistrationDialogProps {
  slug: string;
  eventTitle: string;
}

export function CancelRegistrationDialog({
  slug,
  eventTitle,
}: CancelRegistrationDialogProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConfirmCancel() {
    setError(null);
    startTransition(async () => {
      const result = await cancelRegistrationAction({ slug });
      if (!result.ok) {
        setError(result.error ?? 'Failed to cancel registration.');
        return;
      }

      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        type="button"
        className="inline rounded-sm font-normal text-[#5c6168] underline decoration-[#d0d3d8] underline-offset-[3px] transition-colors hover:text-[#131517] hover:decoration-[#131517] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
      >
        canceling your registration
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <DialogTitle>Cancel Registration</DialogTitle>
        <DialogDescription className="mt-1.5">
          Are you sure you want to cancel your registration for {eventTitle}?
          The host will be notified and your spot may be released.
        </DialogDescription>

        {error ? (
          <p role="alert" className="mt-3 text-xs font-medium text-red-700">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2">
          <DialogClose render={<Button variant="secondary" type="button" />}>
            Keep Registration
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={handleConfirmCancel}
          >
            {isPending ? 'Canceling...' : 'Confirm Cancel'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface RestoreRegistrationButtonProps {
  slug: string;
}

export function RestoreRegistrationButton({
  slug,
}: RestoreRegistrationButtonProps) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRestore() {
    setError(null);
    startTransition(async () => {
      const result = await restoreRegistrationAction({ slug });
      if (!result.ok) {
        setError(result.error ?? 'Failed to restore registration.');
      }
    });
  }

  return (
    <div className="mt-4">
      <Button
        type="button"
        onClick={handleRestore}
        disabled={isPending}
        className="min-h-11 px-4 md:min-h-0 md:h-9"
      >
        {isPending ? 'Restoring...' : 'Register Again'}
      </Button>

      {error ? (
        <p role="alert" className="mt-2 text-xs font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
