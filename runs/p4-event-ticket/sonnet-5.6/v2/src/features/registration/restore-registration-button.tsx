'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistration } from './registration-actions';

export function RestoreRegistrationButton({ eventSlug }: { eventSlug: string }) {
  const [restorationError, setRestorationError] = useState<string | null>(null);
  const [isRestoring, startRestoration] = useTransition();

  function registerAgain() {
    setRestorationError(null);
    startRestoration(async () => {
      const restorationResult = await restoreRegistration(eventSlug);
      if (!restorationResult.ok) {
        setRestorationError(restorationResult.error);
      }
    });
  }

  return (
    <>
      <Button disabled={isRestoring} onClick={registerAgain} className="max-md:h-11">
        Register Again
      </Button>

      {restorationError && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {restorationError}
        </p>
      )}
    </>
  );
}
