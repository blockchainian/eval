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
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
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
        setError(result.error ?? 'Unable to update subscription.');
      }
    });
  }

  return (
    <div className="flex flex-col items-end">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={handleToggle}
        disabled={isPending}
        aria-pressed={optimisticSubscribed}
        aria-label={
          optimisticSubscribed
            ? `Subscribed to ${communityName}`
            : `Subscribe to ${communityName}`
        }
        className="size-11 rounded-full bg-[#e9eaee] text-[#4d5158] hover:bg-[#dfe1e6] hover:text-[#131517] md:size-8"
      >
        {optimisticSubscribed ? (
          <UserCheck className="size-[15px] stroke-[1.9]" aria-hidden="true" />
        ) : (
          <UserPlus className="size-[15px] stroke-[1.9]" aria-hidden="true" />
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
