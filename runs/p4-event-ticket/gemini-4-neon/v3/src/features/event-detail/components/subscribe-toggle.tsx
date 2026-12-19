'use client';

import { Check, Plus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { toggleSubscriptionAction } from '@/features/event-detail/actions';
import { cn } from '@/utils/cn';

interface SubscribeToggleProps {
  communityName: string;
  isSubscribed: boolean;
}

export function SubscribeToggle({
  communityName,
  isSubscribed,
}: SubscribeToggleProps) {
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(
    isSubscribed,
    (_current: boolean, next: boolean) => next,
  );

  function handleToggle() {
    const nextValue = !optimisticSubscribed;
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticSubscribed(nextValue);
      const result = await toggleSubscriptionAction({ subscribed: nextValue });
      if (!result.ok) {
        setErrorMessage(result.error);
      }
    });
  }

  const label = optimisticSubscribed
    ? `Subscribed to ${communityName}`
    : `Subscribe to ${communityName}`;

  return (
    <div className="flex flex-col items-end">
      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-pressed={optimisticSubscribed}
        aria-label={label}
        title={optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
        disabled={isPending}
        onClick={handleToggle}
        className={cn(
          'size-11 shrink-0 rounded-full border transition-colors md:size-8',
          optimisticSubscribed
            ? 'border-[var(--border-subtle)] bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-neutral-200'
            : 'border-neutral-900 bg-neutral-900 text-white hover:bg-neutral-800',
        )}
      >
        {optimisticSubscribed ? (
          <Check className="size-4" aria-hidden="true" />
        ) : (
          <Plus className="size-4" aria-hidden="true" />
        )}
      </Button>
      {errorMessage ? (
        <p role="alert" className="mt-1 text-xs text-red-700">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
