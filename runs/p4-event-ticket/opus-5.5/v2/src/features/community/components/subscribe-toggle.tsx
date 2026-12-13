'use client';

import { BellRing, Check } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { setCommunitySubscription } from '@/features/community/actions';
import { cn } from '@/utils/cn';

interface SubscribeToggleProps {
  communityName: string;
  isSubscribed: boolean;
}

export function SubscribeToggle({ communityName, isSubscribed }: SubscribeToggleProps) {
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(isSubscribed);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggle() {
    const next = !optimisticSubscribed;
    setError(null);

    startTransition(async () => {
      setOptimisticSubscribed(next);
      const result = await setCommunitySubscription(next);
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        aria-pressed={optimisticSubscribed}
        aria-busy={isPending}
        onClick={toggle}
        className={cn(
          'inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/25 md:h-9 md:px-3.5',
          optimisticSubscribed
            ? 'bg-control text-ink hover:bg-neutral-200 active:bg-neutral-300'
            : 'bg-neutral-900 text-white hover:bg-neutral-800 active:bg-neutral-700',
        )}
      >
        {optimisticSubscribed ? (
          <Check className="size-4" aria-hidden />
        ) : (
          <BellRing className="size-4" aria-hidden />
        )}
        {optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
        <span className="sr-only"> {communityName}</span>
      </button>
      {error ? (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
