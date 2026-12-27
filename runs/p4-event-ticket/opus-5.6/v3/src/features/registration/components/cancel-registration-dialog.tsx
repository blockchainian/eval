'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { IDLE_ACTION_STATE } from '@/types/action';
import { cancelRegistration } from '@/features/registration/actions';

export function CancelRegistrationDialog({ eventSlug }: { eventSlug: string }) {
  const [cancelState, cancelRegistrationAction, isPending] = useActionState(
    cancelRegistration,
    IDLE_ACTION_STATE,
  );

  return (
    <Dialog>
      <DialogTrigger className="cursor-pointer rounded-sm underline decoration-neutral-300 underline-offset-4 outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-neutral-900/60 max-md:min-h-11">
        canceling your registration
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Cancel Registration?</DialogTitle>
        <DialogDescription className="mt-1">
          The host will be notified and your ticket will stop working. You can register again later.
        </DialogDescription>

        {cancelState.status === 'error' && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {cancelState.message}
          </p>
        )}

        <form action={cancelRegistrationAction} className="mt-5 flex flex-col gap-2">
          <input type="hidden" name="eventSlug" value={eventSlug} />
          <Button type="submit" variant="destructive" size="lg" disabled={isPending}>
            Cancel Registration
          </Button>
          <DialogClose render={<Button variant="outline" size="lg" />}>
            Keep Registration
          </DialogClose>
        </form>
      </DialogContent>
    </Dialog>
  );
}
