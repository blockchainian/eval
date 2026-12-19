'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { setRegistrationStatus } from '@/features/registration/actions';

export function RegisterAgainButton() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick() {
    startTransition(async () => {
      const result = await setRegistrationStatus('going');
      setError(result.status === 'error' ? result.message : null);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <Button size="lg" onClick={handleClick} disabled={isPending} className="w-full sm:w-fit">
        {isPending ? 'Registering…' : 'Register Again'}
      </Button>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
