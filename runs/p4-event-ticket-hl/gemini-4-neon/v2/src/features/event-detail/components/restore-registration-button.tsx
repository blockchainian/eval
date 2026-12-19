'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistrationAction } from '@/features/event-detail/actions';

export function RestoreRegistrationButton() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRestore() {
    setErrorMessage(null);

    startTransition(async () => {
      const result = await restoreRegistrationAction();
      if (!result.ok) {
        setErrorMessage(result.error ?? 'Failed to restore registration.');
      }
    });
  }

  return (
    <div>
      <Button
        type="button"
        onClick={handleRestore}
        disabled={isPending}
        className="min-h-11 rounded-lg px-4 text-sm font-medium md:h-9 md:min-h-0"
      >
        {isPending ? 'Registering...' : 'Register Again'}
      </Button>
      {errorMessage ? (
        <p role="alert" className="mt-2 text-xs font-medium text-red-700">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
