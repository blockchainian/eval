'use client';

import { useActionState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { changeAttendance } from './actions';

export function CancelRegistration() {
  const [error, cancel, pending] = useActionState(
    () => changeAttendance('cancelled'),
    null,
  );

  return (
    <Dialog>
      <DialogTrigger className="min-h-11 font-medium underline underline-offset-2 hover:text-(--text-primary) md:min-h-0">
        canceling your registration
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Cancel registration?</DialogTitle>
        <DialogDescription className="my-3">
          Your host will be notified and your ticket will be canceled.
        </DialogDescription>
        <form action={cancel} className="grid gap-2">
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <Button type="submit" variant="destructive" size="lg" disabled={pending}>
            Cancel Registration
          </Button>
          <DialogClose className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
            Keep Registration
          </DialogClose>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RegisterAgain() {
  const [error, restore, pending] = useActionState(
    () => changeAttendance('going'),
    null,
  );

  return (
    <form action={restore}>
      <Button type="submit" size="lg" disabled={pending}>Register Again</Button>
      {error && <p role="alert" className="mt-2 text-red-700">{error}</p>}
    </form>
  );
}
