'use client';

import { useActionState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { DialogHeading } from '@/components/ui/dialog-heading';
import { setRegistration } from '@/features/event/actions';

function CancelForm() {
  const [result, submit, pending] = useActionState(setRegistration, null);

  return (
    <form action={submit} className="dialog-form">
      <input type="hidden" name="registration" value="cancel" />
      {result && !result.ok && <p className="form-error" role="alert">{result.error}</p>}
      <div className="dialog-actions">
        <DialogClose className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
          Keep Ticket
        </DialogClose>
        <Button type="submit" variant="destructive" size="lg" disabled={pending}>
          {pending ? 'Canceling…' : 'Cancel Registration'}
        </Button>
      </div>
    </form>
  );
}

export function CancelRegistrationDialog() {
  return (
    <Dialog>
      <DialogTrigger className="cancel-link">canceling your registration</DialogTrigger>
      <DialogContent>
        <DialogHeading
          title="Cancel Registration?"
          description="The host will be notified and your ticket will be canceled."
        />
        <CancelForm />
      </DialogContent>
    </Dialog>
  );
}

export function RestoreRegistrationButton() {
  const [result, submit, pending] = useActionState(setRegistration, null);

  return (
    <form action={submit} className="restore-registration">
      <input type="hidden" name="registration" value="restore" />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? 'Registering…' : 'Register Again'}
      </Button>
      {result && !result.ok && <p className="form-error" role="alert">{result.error}</p>}
    </form>
  );
}
