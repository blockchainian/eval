'use client';

import { useActionState, useState } from 'react';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { saveRegistration } from '@/features/event/actions';

function CancelForm({ onSuccess }: { onSuccess: () => void }) {
  const [error, submit, pending] = useActionState(async () => {
    const result = await saveRegistration('cancel');
    if (!result.ok) {
      return result.error;
    }
    onSuccess();
    return '';
  }, '');

  return (
    <form className="dialog-form" action={submit}>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-buttons">
        <DialogClose className="dialog-button">Keep Registration</DialogClose>
        <button className="dialog-button destructive-button" type="submit" disabled={pending}>Cancel Registration</button>
      </div>
    </form>
  );
}

export function CancelRegistration() {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="cancel-trigger">canceling your registration</DialogTrigger>.
      <DialogContent className="action-dialog">
        <DialogTitle>Cancel Registration</DialogTitle>
        <DialogDescription>Cancel your registration for this event?</DialogDescription>
        {open && <CancelForm onSuccess={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

export function RestoreRegistration() {
  const [error, submit, pending] = useActionState(async () => {
    const result = await saveRegistration('restore');
    return result.ok ? '' : result.error;
  }, '');

  return (
    <form className="restore-form" action={submit}>
      <button className="dialog-button primary-button" type="submit" disabled={pending}>Register Again</button>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  );
}
