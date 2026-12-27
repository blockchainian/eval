'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { updateRegistrationStatusAction } from '@/features/registration/actions';
import { settleAction } from '@/lib/actions/settle-action';

export function RegisterAgainButton() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function restoreRegistration() {
    startTransition(async () => {
      const result = await settleAction(updateRegistrationStatusAction('going'));
      setErrorMessage(result.status === 'error' ? result.message : null);
    });
  }

  return (
    <>
      <Button size="lg" disabled={isPending} onClick={restoreRegistration}>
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
