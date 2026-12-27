'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistrationAction } from '@/features/registration/actions';

export function RestoreRegistrationButton({ eventSlug }: { eventSlug: string }) {
  const [errorMessage, setErrorMessage] = useState<string>();
  const [isPending, startTransition] = useTransition();

  function restoreRegistration() {
    startTransition(async () => {
      const restorationResult = await restoreRegistrationAction(eventSlug);

      startTransition(() => {
        setErrorMessage(restorationResult.errorMessage);
      });
    });
  }

  return (
    <>
      <Button disabled={isPending} onClick={restoreRegistration}>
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
