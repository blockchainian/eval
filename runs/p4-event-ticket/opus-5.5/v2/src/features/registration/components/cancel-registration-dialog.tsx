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
import { cancelRegistration } from '@/features/registration/actions';

export function CancelRegistrationDialog() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function confirm() {
    setError(null);
    startTransition(async () => {
      const result = await cancelRegistration();

      if (result.status === 'error') {
        setError(result.message);
        return;
      }

      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="font-medium max-md:-my-3 max-md:py-3 text-fg underline decoration-fg/30 underline-offset-2 transition-colors hover:decoration-fg">
        canceling your registration
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Cancel Registration?</DialogTitle>
        <DialogDescription className="mt-1 text-fg-secondary">
          The host will be notified and your ticket will no longer be valid.
        </DialogDescription>
        <p role="alert" className="mt-3 text-sm text-accent-event empty:hidden">
          {error}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <DialogClose className={buttonVariants({ variant: 'ghost', className: 'max-md:h-11' })}>
            Keep Registration
          </DialogClose>
          <Button variant="destructive" onClick={confirm} disabled={pending} className="max-md:h-11">
            {pending ? 'Canceling…' : 'Cancel Registration'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
