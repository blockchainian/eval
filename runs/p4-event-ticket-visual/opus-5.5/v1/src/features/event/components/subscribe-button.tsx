'use client';

import { UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { setSubscriptionAction } from '@/features/event/actions/event-actions';
import { cn } from '@/utils/cn';

interface SubscribeButtonProps {
  slug: string;
  communityName: string;
  isSubscribed: boolean;
}

export function SubscribeButton({ slug, communityName, isSubscribed }: SubscribeButtonProps) {
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(isSubscribed);
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const Icon = optimisticSubscribed ? UserRoundCheck : UserRoundPlus;

  function toggle() {
    const next = !optimisticSubscribed;

    startTransition(async () => {
      setOptimisticSubscribed(next);
      const result = await setSubscriptionAction(slug, next);
      setError(result.status === 'error' ? result.message : null);
    });
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-pressed={optimisticSubscribed}
        aria-label={`Subscribe to ${communityName}`}
        title={optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
        onClick={toggle}
        className={cn(
          'flex size-11 items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-neutral-900/20 motion-reduce:transition-none md:size-8',
          optimisticSubscribed
            ? 'bg-control text-ink-secondary hover:bg-[#e5e4e9]'
            : 'bg-ink text-white hover:bg-neutral-800',
        )}
      >
        <Icon aria-hidden className="size-4" />
      </button>
      {error ? (
        <p role="alert" className="absolute top-full right-0 mt-1 w-48 text-right text-xs text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
