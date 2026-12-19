'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { setRegistration } from './actions';
import { MutationDialog } from './mutation-dialog';

export function CancelRegistration({ slug }: { slug: string }) {
  return (
    <MutationDialog
      trigger={<button className="min-h-11 text-left font-medium text-neutral-700 underline underline-offset-2 hover:text-neutral-950 md:min-h-0">canceling your registration</button>}
      title="Cancel Registration"
      description="Cancel your registration and notify the host that you can no longer attend?"
      submitLabel="Cancel Registration"
      submit={() => setRegistration(slug, 'cancelled')}
    />
  );
}

export function RestoreRegistration({ slug }: { slug: string }) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function restore() {
    setError(undefined);

    startTransition(async () => {
      const result = await setRegistration(slug, 'going');
      if (result.error) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="grid justify-items-start gap-2">
      <Button type="button" size="lg" disabled={pending} onClick={restore}>Register Again</Button>
      {error && <p className="text-sm text-red-800" role="alert">{error}</p>}
    </div>
  );
}
