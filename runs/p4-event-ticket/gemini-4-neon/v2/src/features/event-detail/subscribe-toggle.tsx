'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { Check, Plus } from 'lucide-react';
import { toggleSubscriptionAction } from '@/features/event-detail/actions';

interface SubscribeToggleProps {
  eventSlug: string;
  communityName: string;
  initialSubscribed: boolean;
}

export function SubscribeToggle({
  eventSlug,
  communityName,
  initialSubscribed,
}: SubscribeToggleProps) {
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [optimisticSubscribed, setOptimisticSubscribed] =
    useOptimistic(initialSubscribed);

  function handleToggle() {
    const nextSubscribed = !optimisticSubscribed;
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticSubscribed(nextSubscribed);
      const result = await toggleSubscriptionAction({
        slug: eventSlug,
        subscribed: nextSubscribed,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
      }
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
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
        className={
          optimisticSubscribed
            ? 'inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-control)] text-[var(--text-primary)] transition-colors hover:bg-neutral-200/90 active:bg-neutral-300/70 focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none disabled:opacity-60 md:size-9'
            : 'inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-white transition-colors hover:bg-neutral-800 active:bg-neutral-950 focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none disabled:opacity-60 md:size-9'
        }
      >
        {optimisticSubscribed ? (
          <Check className="size-4" aria-hidden="true" />
        ) : (
          <Plus className="size-4" aria-hidden="true" />
        )}
      </button>

      {errorMessage && (
        <p role="alert" className="text-xs text-red-700">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
