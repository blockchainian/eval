'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { ErrorMessage } from '@/components/ui/text-field';
import { restoreRegistrationAction } from '@/features/registration/actions';

export function RegisterAgainButton({ eventSlug }: { eventSlug: string }) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function restoreRegistration() {
    setErrorMessage(null);

    startTransition(async () => {
      const result = await restoreRegistrationAction(eventSlug);
      if (!result.ok) {
        setErrorMessage(result.errorMessage);
      }
    });
  }

  return (
    <div className="mt-4 flex flex-col items-start gap-2">
      <Button disabled={isPending} onClick={restoreRegistration} className="max-md:w-full">
        {isPending ? 'Registering…' : 'Register Again'}
      </Button>
      {errorMessage && <ErrorMessage>{errorMessage}</ErrorMessage>}
    </div>
  );
}
