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
            className="inline font-medium text-[var(--text-primary)] underline decoration-black/30 underline-offset-3 transition-colors hover:decoration-black/70"
          />
        }
      >
        canceling your registration
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)] p-6">
        <DialogTitle>Cancel Registration?</DialogTitle>
        <DialogDescription className="mt-1.5">
          Your spot for {eventTitle} will be released and the hosts will be
          notified. You can register again later if seats are available.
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
                className="h-11 md:h-9"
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
            className="h-11 md:h-9"
          >
            {isPending ? 'Canceling...' : 'Cancel Registration'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
