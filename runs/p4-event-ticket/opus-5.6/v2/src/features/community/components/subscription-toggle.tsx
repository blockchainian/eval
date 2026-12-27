'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { updateSubscriptionAction } from '@/features/community/actions';

interface SubscriptionToggleProps {
  communityName: string;
  isSubscribed: boolean;
}

export function SubscriptionToggle({ communityName, isSubscribed }: SubscriptionToggleProps) {
  const [optimisticIsSubscribed, setOptimisticIsSubscribed] = useOptimistic(isSubscribed);
  const [errorMessage, setErrorMessage] = useState<string>();
  const [, startTransition] = useTransition();

  function toggleSubscription() {
    const nextIsSubscribed = !optimisticIsSubscribed;

    startTransition(async () => {
      setOptimisticIsSubscribed(nextIsSubscribed);
      const subscriptionResult = await updateSubscriptionAction(nextIsSubscribed);

      startTransition(() => {
        setErrorMessage(subscriptionResult.errorMessage);
      });
    });
  }

  return (
    <>
      <Button
        variant="secondary"
        size="icon-sm"
        aria-label={`Subscribe to ${communityName}`}
        aria-pressed={optimisticIsSubscribed}
        className="rounded-full bg-[#e9e7e8]"
        onClick={toggleSubscription}
      >
        <SubscriberIcon isSubscribed={optimisticIsSubscribed} />
      </Button>

      {errorMessage && (
        <p
          role="alert"
          className="absolute top-full right-0 z-10 rounded-lg bg-elevated px-3 py-2 text-sm text-red-700 shadow-md"
        >
          {errorMessage}
        </p>
      )}
    </>
  );
}

function SubscriberIcon({ isSubscribed }: { isSubscribed: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-3.5"
    >
      <path d="M18 10c.5-1 .7-1.8.7-2.6a6.4 6.4 0 0 0-12.8 0c0 3 3 4.2 3 6.4 0 2.6-7.2 1.8-7.2 5.6 0 2.4 3.6 3.2 10.4 3.2" />
      <path d={isSubscribed ? 'm15 18 2.5 2.5L22.5 14' : 'M18.5 14v8M14.5 18h8'} />
    </svg>
  );
}
