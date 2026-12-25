'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistration } from '@/features/registration/actions';

export function RegisterAgainButton() {
  const [isRestoring, startRestoring] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handleRegisterAgain() {
    startRestoring(async () => {
      const result = await restoreRegistration();
      setErrorMessage(result.ok ? null : result.message);
    });
  }

  return (
    <>
      <Button onClick={handleRegisterAgain} disabled={isRestoring} focusableWhenDisabled>
        {isRestoring ? 'Registering…' : 'Register Again'}
      </Button>
      {errorMessage && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {errorMessage}
        </p>
      )}
    </>
  );
}
