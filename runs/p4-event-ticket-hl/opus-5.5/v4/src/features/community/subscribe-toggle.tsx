'use client';

import { UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { setSubscription } from '@/features/community/actions';
import { cn } from '@/utils/cn';

interface SubscribeToggleProps {
  communityName: string;
  isSubscribed: boolean;
}

export function SubscribeToggle({ communityName, isSubscribed }: SubscribeToggleProps) {
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(isSubscribed);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const Icon = optimisticSubscribed ? UserRoundCheck : UserRoundPlus;

  function handleClick() {
    const nextValue = !optimisticSubscribed;
    setError(null);

    startTransition(async () => {
      setOptimisticSubscribed(nextValue);
      const result = await setSubscription(nextValue);

      if (result.status === 'error') {
        setError(result.message);
      }
    });
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-pressed={optimisticSubscribed}
        aria-label={`Subscribe to ${communityName}`}
        aria-busy={isPending}
        title={optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
        onClick={handleClick}
        className={cn(
          'inline-flex size-11 items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:size-8',
          optimisticSubscribed
            ? 'bg-[var(--surface-control)] text-[var(--text-secondary)] hover:bg-neutral-200'
            : 'bg-[var(--text-primary)] text-white hover:bg-neutral-800',
        )}
      >
        <Icon className="size-4" aria-hidden />
      </button>
      {error ? (
        <p role="alert" className="absolute top-full right-0 mt-1 w-48 text-right text-xs text-[var(--text-danger)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
