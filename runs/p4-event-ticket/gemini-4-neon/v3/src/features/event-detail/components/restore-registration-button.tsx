'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistrationAction } from '@/features/event-detail/actions';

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
      const result = await restoreRegistrationAction(eventSlug);
      if (!result.ok) {
        setErrorMessage(result.error);
      }
    });
  }

  return (
    <div className="mt-4">
      <Button
        type="button"
        variant="default"
        disabled={isPending}
        onClick={handleRestore}
        className="min-h-11 rounded-xl px-4 md:min-h-0 md:h-9 md:rounded-lg"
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
