'use client';

import { useState, useTransition } from 'react';
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { cancelRegistration } from '@/features/registration/actions';

export function CancelRegistrationDialog() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function confirm() {
    setError(null);

    startTransition(async () => {
      const result = await cancelRegistration();
      if (result.ok) {
        setOpen(false);
        return;
      }

      setError(result.message);
    });
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) {
          setOpen(next);
          setError(null);
        }
      }}
    >
      <AlertDialogTrigger className="relative cursor-pointer font-medium text-ink underline after:absolute after:-inset-x-1 after:-inset-y-3 after:content-[''] md:after:hidden decoration-ink/30 underline-offset-[3px] transition-colors outline-none hover:decoration-ink focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ink/30">
        canceling your registration
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>Cancel your registration?</AlertDialogTitle>
        <AlertDialogDescription className="mt-1.5">
          Your spot will be released, the hosts will be notified and your ticket QR code will
          stop working.
        </AlertDialogDescription>
        <p aria-live="polite" className="min-h-5 pt-2 text-[13px] text-destructive">
          {error}
        </p>
        <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <AlertDialogClose render={<Button variant="secondary" disabled={pending} />}>
            Keep Registration
          </AlertDialogClose>
          <Button variant="destructive" onClick={confirm} disabled={pending} focusableWhenDisabled>
            {pending ? 'Canceling…' : 'Cancel Registration'}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
