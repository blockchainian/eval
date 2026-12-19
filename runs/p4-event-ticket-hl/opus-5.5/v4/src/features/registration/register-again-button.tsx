'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistration } from '@/features/registration/actions';

export function RegisterAgainButton() {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    setError(null);

    startTransition(async () => {
      const result = await restoreRegistration();

      if (result.status === 'error') {
        setError(result.message);
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <Button size="lg" disabled={isPending} onClick={handleClick} className="w-full md:w-auto md:self-start">
        {isPending ? 'Registering…' : 'Register Again'}
      </Button>
      {error ? (
        <p role="alert" className="text-sm text-[var(--text-danger)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
