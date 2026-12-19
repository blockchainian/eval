'use client';

import { Bell, BellRing } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { setSubscription } from './actions';

export function Subscription({ slug, subscribed }: { slug: string; subscribed: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(subscribed);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const Icon = optimistic ? BellRing : Bell;
  const label = optimistic ? 'Subscribed' : 'Subscribe';

  function toggle() {
    setError(undefined);
    startTransition(async () => {
      setOptimistic(!optimistic);
      const result = await setSubscription(slug, !optimistic);
      if (result.error) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="relative">
      <Button
        type="button"
        className="size-11 rounded-full"
        variant={optimistic ? 'secondary' : 'outline'}
        size="icon"
        aria-label={label}
        aria-pressed={optimistic}
        title={label}
        disabled={pending}
        onClick={toggle}
      >
        <Icon aria-hidden="true" size={17} />
      </Button>
      {error && <span className="absolute top-full right-0 z-10 mt-1 w-44 rounded-md bg-white p-2 text-sm text-red-800" role="alert">{error}</span>}
    </div>
  );
}
