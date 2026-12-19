'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { setSubscription } from '@/features/community/actions';
import { cn } from '@/utils/cn';

export function SubscribeToggle({ isSubscribed }: { isSubscribed: boolean }) {
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(isSubscribed);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function toggle() {
    const next = !optimisticSubscribed;

    setError(null);
    startTransition(async () => {
      setOptimisticSubscribed(next);
      const result = await setSubscription(next);

      if (result.status === 'error') {
        setError(result.message);
      }
    });
  }

  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        aria-pressed={optimisticSubscribed}
        onClick={toggle}
        className={cn(
          'inline-flex h-8 items-center rounded-full px-3.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-fg/20 max-md:h-11 max-md:px-4',
          optimisticSubscribed
            ? 'bg-control text-fg-secondary hover:bg-control/70 active:bg-control/90'
            : 'bg-fg text-elevated hover:bg-fg/85 active:bg-fg/90',
        )}
      >
        {optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
      </button>
      <p role="alert" className="text-xs text-accent-event empty:hidden">
        {error}
      </p>
    </div>
  );
}
