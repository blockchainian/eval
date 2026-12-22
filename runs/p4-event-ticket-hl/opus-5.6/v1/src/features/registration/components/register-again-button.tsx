'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistrationAction } from '@/features/registration/actions';

interface RegisterAgainButtonProps {
  eventSlug: string;
}

export function RegisterAgainButton({ eventSlug }: RegisterAgainButtonProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRestoring, startRestoreTransition] = useTransition();

  function restoreRegistration() {
    setErrorMessage(null);

    startRestoreTransition(async () => {
      const result = await restoreRegistrationAction(eventSlug);
      if (result.status === 'error') {
        setErrorMessage(result.errorMessage);
      }
    });
  }

  return (
    <div className="mt-4 grid justify-items-start gap-2">
      <Button size="lg" disabled={isRestoring} onClick={restoreRegistration}>
        Register Again
      </Button>
      {errorMessage && (
        <p role="alert" className="text-sm text-danger">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
