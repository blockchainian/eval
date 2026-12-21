'use client';

import { useOptimistic, useTransition } from 'react';
import { Check, Plus } from 'lucide-react';
import { toggleSubscriptionAction } from '@/features/event-detail/actions';
import { cn } from '@/utils/cn';

interface SubscribeToggleProps {
  communityName: string;
  initialSubscribed: boolean;
}

export function SubscribeToggle({
  communityName,
  initialSubscribed,
}: SubscribeToggleProps) {
  const [isPending, startTransition] = useTransition();
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(
    initialSubscribed,
    (_currentState: boolean, nextState: boolean) => nextState,
  );

  function handleToggle() {
    const nextSubscribed = !optimisticSubscribed;

    startTransition(async () => {
      setOptimisticSubscribed(nextSubscribed);
      await toggleSubscriptionAction(nextSubscribed);
    });
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={isPending}
      aria-pressed={optimisticSubscribed}
      aria-label={
        optimisticSubscribed
          ? `Subscribed to ${communityName}`
          : `Subscribe to ${communityName}`
      }
      title={optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
      className={cn(
        'inline-flex size-11 shrink-0 items-center justify-center rounded-full border transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 disabled:opacity-70 md:size-8',
        optimisticSubscribed
          ? 'border-[var(--border-subtle)] bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-neutral-200 active:bg-neutral-300/80'
          : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:bg-neutral-100 hover:text-[var(--text-primary)] active:bg-neutral-200/80',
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
