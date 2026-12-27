'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistration } from '@/features/registration/registration-actions';

export function RegisterAgainButton() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRestoring, startRestoration] = useTransition();

  function handleRegisterAgain() {
    startRestoration(async () => {
      const result = await restoreRegistration();
      setErrorMessage(result.ok ? null : result.error);
    });
  }

  return (
    <>
      <Button size="lg" disabled={isRestoring} onClick={handleRegisterAgain}>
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
