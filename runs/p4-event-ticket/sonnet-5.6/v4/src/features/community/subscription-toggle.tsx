'use client';

import { UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { setCommunitySubscription } from '@/features/community/actions';

interface SubscriptionToggleProps {
  communityName: string;
  isSubscribed: boolean;
}

export function SubscriptionToggle({ communityName, isSubscribed }: SubscriptionToggleProps) {
  const [isOptimisticallySubscribed, setOptimisticSubscription] = useOptimistic(isSubscribed);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const SubscriptionIcon = isOptimisticallySubscribed ? UserRoundCheck : UserRoundPlus;

  function toggleSubscription() {
    const shouldSubscribe = !isOptimisticallySubscribed;
    setErrorMessage(null);
    startTransition(async () => {
      setOptimisticSubscription(shouldSubscribe);
      const actionResult = await setCommunitySubscription(shouldSubscribe);
      if (!actionResult.ok) {
        setErrorMessage(actionResult.error);
      }
    });
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-label={`Subscribe to ${communityName}`}
        aria-pressed={isOptimisticallySubscribed}
        onClick={toggleSubscription}
        className="flex size-11 items-center justify-center rounded-full bg-control text-secondary outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-neutral-900/40 md:size-[1.875rem]"
      >
        <SubscriptionIcon aria-hidden className="size-4" />
      </button>

      {errorMessage && (
        <p role="alert" className="absolute top-full right-0 z-10 w-48 bg-canvas text-right text-xs text-red-700">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
