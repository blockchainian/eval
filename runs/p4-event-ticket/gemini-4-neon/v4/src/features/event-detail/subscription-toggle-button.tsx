'use client';

import { Check, Plus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { toggleSubscriptionAction } from '@/features/event-detail/actions';

interface SubscriptionToggleButtonProps {
  eventSlug: string;
  communityName: string;
  initialSubscribed: boolean;
}

export function SubscriptionToggleButton({
  eventSlug,
  communityName,
  initialSubscribed,
}: SubscriptionToggleButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(
    initialSubscribed,
    (_currentState: boolean, nextSubscribed: boolean) => nextSubscribed,
  );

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
    <div className="flex flex-col items-end">
      <Button
        type="button"
        variant={optimisticSubscribed ? 'secondary' : 'outline'}
        size="icon"
        aria-pressed={optimisticSubscribed}
        aria-label={
          optimisticSubscribed
            ? `Subscribed to ${communityName}`
            : `Subscribe to ${communityName}`
        }
        title={optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
        disabled={isPending}
        onClick={handleToggle}
        className="min-h-11 min-w-11 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-[#e5e3ea] md:min-h-8 md:min-w-8 md:size-8"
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
