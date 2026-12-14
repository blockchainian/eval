'use client';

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
import { cancelRegistrationAction } from '@/features/registration/actions/registration-actions';
import { cn } from '@/utils/cn';

interface CancelRegistrationDialogProps {
  eventSlug: string;
  eventTitle: string;
}

export function CancelRegistrationDialog({ eventSlug, eventTitle }: CancelRegistrationDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setError(null);
    }
  }

  function confirmCancel() {
    startTransition(async () => {
      const result = await cancelRegistrationAction(eventSlug);
      if (result.status === 'error') {
        setError(result.message);
        return;
      }

      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger className="rounded-sm text-ink-secondary underline decoration-ink/25 underline-offset-[5px] outline-none hover:text-ink hover:decoration-ink focus-visible:ring-2 focus-visible:ring-neutral-900/20 max-md:-my-3 max-md:py-3">
        canceling your registration
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-lg">Cancel Registration?</DialogTitle>
        <DialogDescription className="mt-1">
          You will lose your spot at {eventTitle} and your ticket will no longer be valid. The host will be notified.
        </DialogDescription>
        {error ? (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {error}
          </p>
        ) : null}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <DialogClose className={cn(buttonVariants({ variant: 'ghost' }), 'h-11 md:h-9')}>
            Keep Registration
          </DialogClose>
          <Button variant="destructive" disabled={isPending} onClick={confirmCancel} className="h-11 md:h-9">
            {isPending ? 'Canceling…' : 'Cancel Registration'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
