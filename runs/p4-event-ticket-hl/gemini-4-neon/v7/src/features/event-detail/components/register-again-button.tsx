'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistrationAction } from '@/features/event-detail/actions';

interface RegisterAgainButtonProps {
  eventSlug: string;
}

export function RegisterAgainButton({ eventSlug }: RegisterAgainButtonProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRestore() {
    setErrorMessage(null);

    startTransition(async () => {
      const result = await restoreRegistrationAction(eventSlug);
      if (!result.ok) {
        setErrorMessage(result.error);
      }
    });
  }

  return (
    <div>
      <Button
        type="button"
        disabled={isPending}
        onClick={handleRestore}
        className="min-h-11 rounded-lg px-4 text-sm font-medium md:h-9 md:min-h-0"
      >
        {isPending ? 'Registering...' : 'Register Again'}
      </Button>
      {errorMessage ? (
        <p role="alert" className="mt-2 text-xs font-medium text-red-700">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
