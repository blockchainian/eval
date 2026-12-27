'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistration } from './actions';

export function RegisterAgainButton() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function registerAgain() {
    setErrorMessage(null);
    startTransition(async () => {
      const actionResult = await restoreRegistration();
      if (!actionResult.ok) {
        setErrorMessage(actionResult.error);
      }
    });
  }

  return (
    <div className="mt-4">
      <Button disabled={isPending} onClick={registerAgain} className="max-md:h-11">
        Register Again
      </Button>

      {errorMessage && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
