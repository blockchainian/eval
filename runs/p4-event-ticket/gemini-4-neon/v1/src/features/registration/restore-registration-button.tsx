'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistrationAction } from '@/features/registration/registration-actions';

interface RestoreRegistrationButtonProps {
  slug: string;
}

export function RestoreRegistrationButton({
  slug,
}: RestoreRegistrationButtonProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRestoreRegistration() {
    setErrorMessage(null);

    startTransition(async () => {
      const result = await restoreRegistrationAction({ slug });
      if (!result.ok) {
        setErrorMessage(result.error);
      }
    });
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        onClick={handleRestoreRegistration}
        disabled={isPending}
        className="min-h-11 md:min-h-9"
      >
        {isPending ? 'Restoring...' : 'Register Again'}
      </Button>

      {errorMessage ? (
        <p
          role="alert"
          className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
