'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistration } from '@/features/registration/actions/restore-registration';
import { focusRegistrationHeading } from '@/features/registration/registration-heading';

export function RegisterAgainButton() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function registerAgain() {
    setErrorMessage(null);

    startTransition(async () => {
      const result = await restoreRegistration();

      if (result.status === 'error') {
        setErrorMessage(result.message);
        return;
      }

      focusRegistrationHeading();
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button disabled={isPending} onClick={registerAgain}>
        Register Again
      </Button>

      {errorMessage && (
        <p role="alert" className="text-sm text-red-700">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
