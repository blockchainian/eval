'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { changeRegistrationAction } from '@/features/registration/actions';

export function RegisterAgainButton() {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        size="lg"
        disabled={isPending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await changeRegistrationAction('restore');
            if (result.status === 'error') {
              setError(result.message);
            }
          });
        }}
        className="md:h-10"
      >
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
