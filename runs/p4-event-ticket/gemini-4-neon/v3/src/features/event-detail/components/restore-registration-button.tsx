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
        setError(result.error);
      }
    });
  }

  return (
    <div className="mt-4">
      <Button
        type="button"
        disabled={isPending}
        onClick={handleRestore}
        className="min-h-11 rounded-xl px-4 text-sm font-semibold md:min-h-9"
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
