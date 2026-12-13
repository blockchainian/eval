'use client';

import { useState, useTransition } from 'react';
import { X } from 'lucide-react';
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
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConfirmCancel(): void {
    setErrorMessage(null);

    startTransition(async () => {
      const result = await cancelRegistrationAction();
      if (!result.ok) {
        setErrorMessage(result.error);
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
      <DialogTrigger
        render={
          <button
            type="button"
            className="inline cursor-pointer font-medium text-[#131517] underline decoration-[rgba(19,21,23,0.35)] underline-offset-[3px] transition-colors hover:decoration-[#131517] focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:outline-none"
          />
        }
      >
        canceling your registration
      </DialogTrigger>

      <DialogContent>
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>Cancel Registration</DialogTitle>
            <DialogDescription className="mt-1">
              Are you sure you want to release your spot for {eventTitle}? Your
              QR ticket will be deactivated, and you can register again if space
              remains.
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close cancel registration dialog"
                className="-mt-1 -mr-1.5"
              />
            }
          >
            <X className="size-4" />
          </DialogClose>
        </div>

        {errorMessage ? (
          <p role="alert" className="mt-3 text-xs text-[#d92d20]">
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-5 flex justify-end gap-2">
          <DialogClose
            render={
              <Button type="button" variant="secondary" disabled={isPending} />
            }
          >
            Keep Spot
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={handleConfirmCancel}
          >
            {isPending ? 'Canceling...' : 'Cancel Registration'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
