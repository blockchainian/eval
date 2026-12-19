'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogTrigger } from '@/components/ui/dialog';
import { updateEvent } from '@/features/event/actions';
import { MutationDialog, MutationError } from '@/features/event/mutation-dialog';

export function CancelDialog() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function cancel() {
    startTransition(async () => {
      setError(undefined);
      const result = await updateEvent({ kind: 'cancel' });
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <Dialog onOpenChange={() => setError(undefined)}>
      <DialogTrigger className="utility-link">canceling your registration</DialogTrigger>
      <MutationDialog title="Cancel Registration" description="Cancel your registration and notify the host that you can no longer attend.">
        {error && <MutationError error={error} />}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <DialogClose render={<Button size="lg" variant="secondary" />}>Keep Registration</DialogClose>
          <Button size="lg" variant="destructive" disabled={pending} onClick={cancel}>
            Cancel Registration
          </Button>
        </div>
      </MutationDialog>
    </Dialog>
  );
}

export function RestoreButton() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function restore() {
    startTransition(async () => {
      setError(undefined);
      const result = await updateEvent({ kind: 'restore' });
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <div>
      <Button className="action-control" disabled={pending} onClick={restore}>Register Again</Button>
      {error && <MutationError error={error} />}
    </div>
  );
}
