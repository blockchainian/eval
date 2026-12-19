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
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRestore() {
    setError(null);

    startTransition(async () => {
      const result = await restoreRegistrationAction({ slug: eventSlug });
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="default"
        disabled={isPending}
        onClick={handleRestore}
        className="min-h-11 px-4 md:min-h-9"
      >
        {isPending ? 'Registering...' : 'Register Again'}
      </Button>

      {error && (
        <p role="alert" className="text-xs font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
