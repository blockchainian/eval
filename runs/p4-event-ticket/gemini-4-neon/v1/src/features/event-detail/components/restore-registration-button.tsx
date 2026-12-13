'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistrationAction } from '@/features/event-detail/actions';

export function RestoreRegistrationButton() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRestore(): void {
    setErrorMessage(null);

    startTransition(async () => {
      const result = await restoreRegistrationAction();
      if (!result.ok) {
        setErrorMessage(result.error);
      }
    });
  }

  return (
    <div>
      <Button
        type="button"
        variant="default"
        size="lg"
        disabled={isPending}
        onClick={handleRestore}
        className="w-full sm:w-auto"
      >
        {isPending ? 'Restoring...' : 'Register Again'}
      </Button>

      {errorMessage ? (
        <p role="alert" className="mt-2 text-xs text-[#d92d20]">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
