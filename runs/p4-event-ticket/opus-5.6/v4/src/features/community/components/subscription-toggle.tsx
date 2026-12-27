'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { updateSubscriptionAction } from '@/features/community/actions';
import { settleAction } from '@/lib/actions/settle-action';

interface SubscriptionToggleProps {
  communityName: string;
  isSubscribed: boolean;
}

export function SubscriptionToggle({
  communityName,
  isSubscribed,
}: SubscriptionToggleProps) {
  const [isOptimisticallySubscribed, setIsOptimisticallySubscribed] =
    useOptimistic(isSubscribed);
  const [subscriptionError, setSubscriptionError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function toggleSubscription() {
    const shouldSubscribe = !isOptimisticallySubscribed;
    setSubscriptionError(null);

    startTransition(async () => {
      setIsOptimisticallySubscribed(shouldSubscribe);

      const result = await settleAction(updateSubscriptionAction(shouldSubscribe));

      // State updates after an await need their own transition to stay in sync.
      startTransition(() => {
        setSubscriptionError(result.status === 'error' ? result.message : null);
      });
    });
  }

  return (
    <div className="relative shrink-0">
      <Button
        variant="secondary"
        size="actionIcon"
        className="rounded-full"
        aria-label={`Subscribe to ${communityName}`}
        aria-pressed={isOptimisticallySubscribed}
        aria-busy={isPending}
        onClick={toggleSubscription}
      >
        <SubscriberIcon isSubscribed={isOptimisticallySubscribed} />
      </Button>

      {subscriptionError && (
        <p
          role="alert"
          className="absolute top-full right-0 z-10 mt-1.5 w-max max-w-60 rounded-lg bg-elevated px-3 py-2 text-sm text-red-700 shadow-lg ring-1 ring-black/5"
        >
          {subscriptionError}
        </p>
      )}
    </div>
  );
}

function SubscriberIcon({ isSubscribed }: { isSubscribed: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 14.25H3.6c-1 0-1.7-.8-1.5-1.8.3-1.5 1.7-2.4 3.4-2.9.6-.2.8-.8.4-1.3C5.2 7.4 4.75 6.3 4.75 5a3.25 3.25 0 0 1 6.5 0c0 1.3-.45 2.4-1.15 3.2-.3.4-.3.8 0 1.1" />
      <path d={isSubscribed ? 'm9.4 11.9 1.5 1.5 3.3-4.1' : 'M12 9.5V14M9.75 11.75h4.5'} />
    </svg>
  );
}
