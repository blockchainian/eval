'use client';

import { Check, Plus } from 'lucide-react';
import { useOptimistic, useTransition } from 'react';
import { toggleSubscriptionAction } from '@/features/event-overview/event-overview-actions';
import { cn } from '@/utils/cn';

interface SubscribeToggleButtonProps {
  slug: string;
  communityName: string;
  initialSubscribed: boolean;
}

export function SubscribeToggleButton({
  slug,
  communityName,
  initialSubscribed,
}: SubscribeToggleButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(
    initialSubscribed,
    (_current: boolean, nextSubscribed: boolean) => nextSubscribed,
  );

  function handleToggleSubscription() {
    const nextSubscribed = !optimisticSubscribed;

    startTransition(async () => {
      setOptimisticSubscribed(nextSubscribed);
      await toggleSubscriptionAction({
        slug,
        subscribed: nextSubscribed,
      });
    });
  }

  const label = optimisticSubscribed
    ? `Subscribed to ${communityName}`
    : `Subscribe to ${communityName}`;

  return (
    <button
      type="button"
      onClick={handleToggleSubscription}
      disabled={isPending}
      aria-pressed={optimisticSubscribed}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 disabled:opacity-60 motion-reduce:transition-none md:min-h-9 md:min-w-9',
        optimisticSubscribed
          ? 'bg-neutral-900 text-white hover:bg-neutral-800'
          : 'border border-[var(--border-subtle)] bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-neutral-200',
      )}
    >
      {optimisticSubscribed ? (
        <Check className="size-4" aria-hidden="true" />
      ) : (
        <Plus className="size-4" aria-hidden="true" />
      )}
    </button>
  );
}
