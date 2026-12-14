'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistrationAction } from '@/features/registration/actions/registration-actions';

interface RegisterAgainButtonProps {
  eventSlug: string;
}

export function RegisterAgainButton({ eventSlug }: RegisterAgainButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function registerAgain() {
    startTransition(async () => {
      const result = await restoreRegistrationAction(eventSlug);
      setError(result.status === 'error' ? result.message : null);
    });
  }

  return (
    <div className="mt-4 flex flex-col items-start gap-2">
      <Button onClick={registerAgain} disabled={isPending} className="h-11 px-4 text-[13.5px] md:h-9">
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
