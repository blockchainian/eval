'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cancelRegistration, restoreRegistration } from '@/features/event/event-actions';

export function CancelRegistrationDialog({ slug }: { slug: string }) {
  return (
    <Dialog>
      <DialogTrigger className="relative rounded-sm font-medium text-(--text-primary) underline underline-offset-2 transition-colors hover:text-(--accent-event) max-md:my-1 max-md:min-h-11">
        canceling your registration
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Cancel Registration</DialogTitle>
        <DialogDescription className="mt-2">Your ticket will be canceled and the host will be notified.</DialogDescription>
        <CancelRegistrationForm slug={slug} />
      </DialogContent>
    </Dialog>
  );
}

function CancelRegistrationForm({ slug }: { slug: string }) {
  const [state, cancel, pending] = useActionState(cancelRegistration.bind(null, slug), {});

  return (
    <form action={cancel} className="mt-4">
      {state.error && <p role="alert" className="mb-3 text-sm text-red-700">{state.error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <DialogClose render={<Button size="lg" variant="ghost" />}>Keep Registration</DialogClose>
        <Button type="submit" size="lg" variant="destructive" disabled={pending}>Confirm Cancellation</Button>
      </div>
    </form>
  );
}

export function RegisterAgainButton({ slug }: { slug: string }) {
  const [state, register, pending] = useActionState(restoreRegistration.bind(null, slug), {});

  return (
    <form action={register} className="mt-4">
      <Button type="submit" size="lg" disabled={pending}>Register Again</Button>
      {state.error && <p role="alert" className="mt-2 text-sm text-red-700">{state.error}</p>}
    </form>
  );
}
