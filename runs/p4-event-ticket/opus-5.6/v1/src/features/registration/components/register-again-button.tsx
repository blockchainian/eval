'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistration } from '@/features/registration/actions/registration-status';

export function RegisterAgainButton() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function registerAgain() {
    setErrorMessage(null);

    startTransition(async () => {
      try {
        const result = await restoreRegistration();

        if (result.status === 'error') {
          setErrorMessage(result.message);
        }
      } catch {
        setErrorMessage('Could not register you again. Please try again.');
      }
    });
  }

  return (
    <>
      <Button className="mt-4 max-md:h-11" disabled={isPending} onClick={registerAgain}>
        Register Again
      </Button>

      {errorMessage && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {errorMessage}
        </p>
      )}
    </>
  );
}
