'use client';

import { useState, useTransition } from 'react';
import { ActionFeedback } from '@/components/action-feedback';
import { Button } from '@/components/ui/button';
import { restoreRegistration } from '@/features/registration/registration-actions';
import { IDLE_RESULT, type ActionResult } from '@/lib/actions/action-result';

export function RegisterAgainButton() {
  const [result, setResult] = useState<ActionResult>(IDLE_RESULT);
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const response = await restoreRegistration();
      setResult(response.status === 'error' ? response : IDLE_RESULT);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <Button size="lg" className="tap-target self-start" disabled={isPending} onClick={handleClick}>
        {isPending ? 'Registering…' : 'Register Again'}
      </Button>
      <ActionFeedback result={result} />
    </div>
  );
}
