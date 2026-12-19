'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistration } from '@/features/event/actions/event-actions';

export function RegisterAgainButton() {
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  function register() {
    setError('');

    startTransition(async () => {
      const result = await restoreRegistration();
      if (result.status === 'error') {
        setError(result.message);
      }
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button onClick={register} disabled={isPending} className="h-11 px-4 md:h-9">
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
