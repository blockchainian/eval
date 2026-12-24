'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistration } from '@/features/registration/actions';

export function RestoreRegistrationButton() {
  const [errorMessage, setErrorMessage] = useState('');
  const [isPending, startTransition] = useTransition();

  function registerAgain() {
    startTransition(async () => {
      const actionState = await restoreRegistration();
      setErrorMessage(actionState.status === 'error' ? actionState.message : '');
    });
  }

  return (
    <div className="mt-4">
      <Button disabled={isPending} onClick={registerAgain} className="h-11 md:h-9">
        Register Again
      </Button>
      <p role="alert" className="text-sm text-red-700">
        {errorMessage}
      </p>
    </div>
  );
}
