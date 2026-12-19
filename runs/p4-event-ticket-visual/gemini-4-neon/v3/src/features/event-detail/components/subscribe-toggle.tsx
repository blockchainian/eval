'use client';

import { UserCheck, UserPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { toggleSubscriptionAction } from '@/features/event-detail/actions';

interface SubscribeToggleProps {
  communityName: string;
  initialSubscribed: boolean;
}

export function SubscribeToggle({
  communityName,
  initialSubscribed,
}: SubscribeToggleProps) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(
    initialSubscribed,
    (_current: boolean, next: boolean) => next,
  );

  function handleToggle() {
    const nextValue = !optimisticSubscribed;
    setError(null);

    startTransition(async () => {
      setOptimisticSubscribed(nextValue);
      const result = await toggleSubscriptionAction(nextValue);
      if (!result.ok) {
        setError(result.error ?? 'Failed to update subscription.');
      }
    });
  }

  return (
    <div className="flex flex-col items-end">
      <Button
        type="button"
        variant="secondary"
        aria-pressed={optimisticSubscribed}
        aria-label={`Subscribe to ${communityName}`}
        disabled={isPending}
        onClick={handleToggle}
        className="min-h-11 min-w-11 rounded-full bg-[#e9e9ee] p-0 text-[#5c6168] hover:bg-[#dfdfe6] hover:text-[#131517] md:size-8 md:min-h-0 md:min-w-0"
      >
        {optimisticSubscribed ? (
          <UserCheck className="size-4 text-[#131517]" aria-hidden="true" />
        ) : (
          <UserPlus className="size-4" aria-hidden="true" />
        )}
      </Button>
      {error ? (
        <p role="alert" className="mt-1 text-xs text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
