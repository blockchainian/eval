'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistration } from '@/features/registration/actions';

interface CancelledRegistrationProps {
  eventSlug: string;
  eventTitle: string;
}

export function CancelledRegistration({
  eventSlug,
  eventTitle,
}: CancelledRegistrationProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRestoring, startRestoring] = useTransition();

  function registerAgain() {
    setErrorMessage(null);

    startRestoring(async () => {
      try {
        const restoreResult = await restoreRegistration(eventSlug);
        if (restoreResult.status === 'error') {
          setErrorMessage(restoreResult.message);
        }
      } catch {
        setErrorMessage('Unable to restore your registration.');
      }
    });
  }

  return (
    <>
      <p className="leading-6 text-secondary">
        You are no longer registered for {eventTitle}.
      </p>

      <Button size="lg" className="mt-4 mb-2" disabled={isRestoring} onClick={registerAgain}>
        Register Again
      </Button>

      {errorMessage ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {errorMessage}
        </p>
      ) : null}
    </>
  );
}
