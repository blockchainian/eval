'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistration } from '@/features/registration/actions';

interface RestoreRegistrationButtonProps {
  eventSlug: string;
}

export function RestoreRegistrationButton({
  eventSlug,
}: RestoreRegistrationButtonProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRestore() {
    setErrorMessage(null);

    startTransition(async () => {
      const result = await restoreRegistration({ slug: eventSlug });

      if (!result.ok) {
        setErrorMessage(result.error ?? 'Could not restore registration.');
      }
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        onClick={handleRestore}
        disabled={isPending}
        className="min-h-11 px-4 md:min-h-9"
      >
        {isPending ? 'Registering...' : 'Register Again'}
      </Button>

      {errorMessage && (
        <p role="alert" className="text-xs text-red-700">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
