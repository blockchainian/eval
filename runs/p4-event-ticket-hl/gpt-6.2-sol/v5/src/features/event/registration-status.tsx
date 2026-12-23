'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { EventFormDialog } from '@/features/event/event-form-dialog';
import { cancelRegistration, restoreRegistration } from '@/features/event/mutations';

export function CancelRegistrationDialog({ slug }: { slug: string }) {
  return (
    <EventFormDialog
      title="Cancel Registration?"
      trigger="canceling your registration"
      triggerClassName="inline-flex min-h-11 items-center underline decoration-black/20 underline-offset-4 md:min-h-0"
      submitLabel="Cancel Registration"
      submit={cancelRegistration.bind(null, slug)}
    >
      <p className="text-sm text-[var(--text-secondary)]">Your ticket will no longer be valid. You can register again from the event page.</p>
    </EventFormDialog>
  );
}

export function RegisterAgain({ slug }: { slug: string }) {
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  function registerAgain() {
    setError('');
    startTransition(async () => {
      const result = await restoreRegistration(slug);
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <>
      <Button size="lg" className="mt-4" onClick={registerAgain} disabled={pending}>Register Again</Button>
      {error && <p role="alert" className="mt-2 text-sm text-red-800">{error}</p>}
    </>
  );
}
