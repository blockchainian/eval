'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { setSubscriptionAction } from '@/features/event/actions';
import { cn } from '@/utils/cn';

interface SubscribeToggleProps {
  isSubscribed: boolean;
  communityName: string;
}

export function SubscribeToggle({ isSubscribed, communityName }: SubscribeToggleProps) {
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(isSubscribed);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function toggleSubscription() {
    const nextSubscribed = !optimisticSubscribed;
    setError(null);

    startTransition(async () => {
      setOptimisticSubscribed(nextSubscribed);
      const result = await setSubscriptionAction(nextSubscribed);
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <button
        type="button"
        onClick={toggleSubscription}
        aria-pressed={optimisticSubscribed}
        aria-busy={isPending || undefined}
        className={cn(
          'inline-flex h-8 items-center justify-center rounded-full px-3.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ink/20 max-md:min-h-11 max-md:px-4',
          optimisticSubscribed
            ? 'bg-control text-ink-secondary hover:bg-neutral-200 hover:text-ink active:bg-neutral-300/80'
            : 'bg-ink text-white hover:bg-neutral-800 active:bg-neutral-700',
        )}
      >
        {optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
        <span className="sr-only"> to {communityName}</span>
      </button>
      {error ? (
        <p role="alert" className="text-xs text-accent-event">
          {error}
        </p>
      ) : null}
    </div>
  );
}
