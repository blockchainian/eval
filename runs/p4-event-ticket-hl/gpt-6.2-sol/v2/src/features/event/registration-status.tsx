'use client';

import { useState, useTransition } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { updateEvent } from '@/features/event/actions';

export function RegistrationStatus({ cancelled }: { cancelled: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function changeStatus() {
    startTransition(async () => {
      setError(null);
      const result = await updateEvent({ kind: cancelled ? 'restore' : 'cancel' });
      setError(result.error);
    });
  }

  if (cancelled) {
    return (
      <div>
        <p className="confirmation">Your ticket is no longer active.</p>
        <Button size="lg" onClick={changeStatus} disabled={pending}>Register Again</Button>
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <Dialog onOpenChange={(open) => { if (open) { setError(null); } }}>
      <DialogTrigger className="cancel-trigger">canceling your registration</DialogTrigger>
      <DialogContent className="form-dialog">
        <DialogTitle>Cancel Registration?</DialogTitle>
        <DialogDescription>Your ticket will be deactivated and your spot released.</DialogDescription>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <DialogClose className={buttonVariants({ variant: 'ghost' })}>Keep Registration</DialogClose>
          <Button variant="destructive" onClick={changeStatus} disabled={pending}>Cancel Registration</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
