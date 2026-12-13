'use client';

import { RotateCcw } from 'lucide-react';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { restoreRegistration } from '@/features/registration/actions';

export function RestoreRegistrationButton() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function restore() {
    setError(null);

    startTransition(async () => {
      const result = await restoreRegistration();
      if (!result.ok) {
        setError(result.message);
      }
    });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Button size="lg" onClick={restore} disabled={pending} focusableWhenDisabled className="w-full sm:w-fit md:h-10">
        <RotateCcw aria-hidden className="size-4" />
        {pending ? 'Registering…' : 'Register Again'}
      </Button>
      <p aria-live="polite" className="text-[13px] text-destructive empty:hidden">
        {error}
      </p>
    </div>
  );
}
