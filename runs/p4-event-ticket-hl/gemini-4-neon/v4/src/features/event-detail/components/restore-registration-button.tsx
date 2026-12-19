'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistrationAction } from '@/features/event-detail/actions';

export function RestoreRegistrationButton() {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRestore() {
    setError(null);
    startTransition(async () => {
      const result = await restoreRegistrationAction();
      if (!result.ok) {
        setError(result.error ?? 'Could not restore registration.');
      }
    });
  }

  return (
    <div>
      <Button
        type="button"
        variant="default"
        disabled={isPending}
        onClick={handleRestore}
        className="min-h-11 md:min-h-0"
      >
        {isPending ? 'Registering...' : 'Register Again'}
      </Button>

      {error ? (
        <p role="alert" className="mt-2 text-xs font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
