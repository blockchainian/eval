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
  eventSlug: string;
  eventTitle: string;
}

export function CancelRegistrationDialog({
  eventSlug,
  eventTitle,
}: CancelRegistrationDialogProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConfirmCancel() {
    setError(null);

    startTransition(async () => {
      const result = await cancelRegistrationAction({ slug: eventSlug });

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
            className="inline cursor-pointer font-medium text-[var(--text-primary)] underline decoration-neutral-400 underline-offset-2 transition-colors hover:decoration-neutral-900 focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none"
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
              Are you sure you want to cancel your spot for {eventTitle}? The
              host will be notified and your ticket will be invalidated.
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close cancel confirmation"
                className="size-8 shrink-0"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        {error && (
          <p role="alert" className="mt-3 text-xs font-medium text-red-700">
            {error}
          </p>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <DialogClose
            render={<Button type="button" variant="secondary" size="sm" />}
          >
            Keep Registration
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            size="sm"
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
