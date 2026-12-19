'use client';

import { Toggle } from '@base-ui/react/toggle';
import { Check } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { setCommunitySubscription } from '@/features/community/actions';
import { cn } from '@/utils/cn';

type SubscribeToggleProps = {
  isSubscribed: boolean;
  communityName: string;
};

export function SubscribeToggle({ isSubscribed, communityName }: SubscribeToggleProps) {
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(isSubscribed);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handlePressedChange(pressed: boolean) {
    startTransition(async () => {
      setOptimisticSubscribed(pressed);
      const result = await setCommunitySubscription(pressed);
      setError(result.status === 'error' ? result.message : null);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Toggle
        pressed={optimisticSubscribed}
        onPressedChange={handlePressedChange}
        aria-busy={isPending || undefined}
        title={`${optimisticSubscribed ? 'Unsubscribe from' : 'Subscribe to'} ${communityName}`}
        className={cn(
          'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 max-md:h-11 max-md:px-4',
          optimisticSubscribed
            ? 'bg-control text-ink-secondary hover:bg-neutral-200 active:bg-neutral-300/80'
            : 'bg-ink text-white hover:bg-neutral-800 active:bg-neutral-700',
        )}
      >
        {optimisticSubscribed ? <Check aria-hidden className="size-3.5" /> : null}
        {optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
      </Toggle>
      {error ? (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
