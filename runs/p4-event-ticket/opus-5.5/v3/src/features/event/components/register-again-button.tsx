'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistrationAction } from '@/features/event/actions';

export function RegisterAgainButton() {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function restoreRegistration() {
    setError(null);
    startTransition(async () => {
      const result = await restoreRegistrationAction();
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        onClick={restoreRegistration}
        disabled={isPending}
        aria-busy={isPending}
        className="max-md:h-11"
      >
        {isPending ? 'Registering…' : 'Register Again'}
      </Button>
      {error ? (
        <p role="alert" className="text-xs text-accent-event">
          {error}
        </p>
      ) : null}
    </div>
  );
}
