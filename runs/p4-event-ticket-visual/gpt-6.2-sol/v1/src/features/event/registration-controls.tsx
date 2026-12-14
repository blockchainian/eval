'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { setRegistration } from '@/features/event/actions';

export function CancelRegistration({ slug }: { slug: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function cancel() {
    startTransition(async () => {
      const result = await setRegistration(slug, 'cancelled');
      setError(result.error);
    });
  }

  return (
    <Dialog onOpenChange={(open) => { if (open) { setError(null); } }}>
      <DialogTrigger className="cancel-trigger">canceling your registration</DialogTrigger>
      <DialogContent className="form-dialog">
        <DialogTitle>Cancel registration?</DialogTitle>
        <DialogDescription>Your ticket will be cancelled and your spot will be released.</DialogDescription>
        {error && <p className="dialog-error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <DialogClose render={<Button variant="outline" />}>Keep Registration</DialogClose>
          <Button variant="destructive" disabled={pending} onClick={cancel}>Cancel Registration</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function RestoreRegistration({ slug }: { slug: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function restore() {
    startTransition(async () => {
      const result = await setRegistration(slug, 'going');
      setError(result.error);
    });
  }

  return (
    <>
      <Button disabled={pending} onClick={restore}>Register Again</Button>
      {error && <p className="dialog-error" role="alert">{error}</p>}
    </>
  );
}
