'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistrationAction } from '@/features/registration/actions';

export function RestoreRegistrationButton() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRestoring, startTransition] = useTransition();

  function handleRestoreRegistration() {
    setErrorMessage(null);

    startTransition(async () => {
      const actionResult = await restoreRegistrationAction();

      if (!actionResult.ok) {
        setErrorMessage(actionResult.error);
      }
    });
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        disabled={isRestoring}
        onClick={handleRestoreRegistration}
        className="max-md:min-h-[44px]"
      >
        {isRestoring ? 'Registering...' : 'Register Again'}
      </Button>

      {errorMessage ? (
        <p role="alert" className="text-[13px] text-red-700">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
