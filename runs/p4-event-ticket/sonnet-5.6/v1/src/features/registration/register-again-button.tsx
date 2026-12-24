'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistration } from '@/features/registration/actions';

export function RegisterAgainButton() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRestoring, startRestoring] = useTransition();

  function registerAgain() {
    startRestoring(async () => {
      const result = await restoreRegistration();
      setErrorMessage(result.ok ? null : result.error);
    });
  }

  return (
    <div className="mt-3">
      <Button className="max-md:h-11" disabled={isRestoring} onClick={registerAgain}>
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
