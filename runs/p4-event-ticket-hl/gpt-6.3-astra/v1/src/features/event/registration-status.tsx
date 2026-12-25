'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { setRegistration } from './actions';

function useRegistrationUpdate() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function update(status: 'going' | 'cancelled') {
    startTransition(async () => {
      const result = await setRegistration(status);
      setError(result.error);
    });
  }

  return { update, pending, error };
}

export function RegisterAgain() {
  const { update, pending, error } = useRegistrationUpdate();

  return (
    <>
      <Button size="lg" disabled={pending} onClick={() => update('going')}>Register Again</Button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

export function CancelRegistration() {
  const { update, pending, error } = useRegistrationUpdate();

  return (
    <Dialog>
      <DialogTrigger className="min-h-11 underline decoration-black/15 underline-offset-4 md:min-h-5">
        canceling your registration
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Cancel registration?</DialogTitle>
        <DialogDescription className="my-4">Your ticket will no longer be valid.</DialogDescription>
        {error && <p role="alert">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <DialogClose render={<Button variant="secondary" size="lg" />}>Keep Ticket</DialogClose>
          <Button variant="destructive" size="lg" disabled={pending} onClick={() => update('cancelled')}>
            Cancel Registration
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
