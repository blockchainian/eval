'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistrationAction } from '@/features/event-detail/actions';

interface RestoreRegistrationButtonProps {
  slug: string;
}

export function RestoreRegistrationButton({
  slug,
}: RestoreRegistrationButtonProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRestore() {
    setErrorMessage(null);

    startTransition(async () => {
      const result = await restoreRegistrationAction({ slug });

      if (!result.ok) {
        setErrorMessage(result.error);
      }
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        variant="default"
        disabled={isPending}
        onClick={handleRestore}
        className="h-11 rounded-[10px] px-4 text-[13.5px] font-medium md:h-9"
      >
        {isPending ? 'Registering...' : 'Register Again'}
      </Button>

      {errorMessage ? (
        <p role="alert" className="text-xs font-medium text-red-700">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
