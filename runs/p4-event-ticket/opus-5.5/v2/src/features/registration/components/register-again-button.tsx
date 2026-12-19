'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistration } from '@/features/registration/actions';

export function RegisterAgainButton() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function register() {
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
      <Button onClick={register} disabled={pending} className="w-full sm:w-fit max-md:h-11">
        {pending ? 'Registering…' : 'Register Again'}
      </Button>
      <p role="alert" className="text-sm text-accent-event empty:hidden">
        {error}
      </p>
    </div>
  );
}
