'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { IDLE_ACTION_STATE } from '@/types/action';
import { restoreRegistration } from '@/features/registration/actions';

export function RestoreRegistrationForm({ eventSlug }: { eventSlug: string }) {
  const [restoreState, restoreRegistrationAction, isPending] = useActionState(
    restoreRegistration,
    IDLE_ACTION_STATE,
  );

  return (
    <form action={restoreRegistrationAction} className="mt-4">
      <input type="hidden" name="eventSlug" value={eventSlug} />
      <Button type="submit" size="lg" disabled={isPending}>
        Register Again
      </Button>

      {restoreState.status === 'error' && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {restoreState.message}
        </p>
      )}
    </form>
  );
}
