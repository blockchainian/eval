'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { updateCommunitySubscription } from '@/features/community/community-actions';

interface CommunitySubscriptionToggleProps {
  communityName: string;
  isSubscribed: boolean;
}

export function CommunitySubscriptionToggle({
  communityName,
  isSubscribed,
}: CommunitySubscriptionToggleProps) {
  const [isOptimisticallySubscribed, setIsOptimisticallySubscribed] = useOptimistic(isSubscribed);
  const [subscriptionError, setSubscriptionError] = useState<string | null>(null);
  const [, startSubscriptionUpdate] = useTransition();

  function toggleSubscription() {
    const isNextSubscribed = !isOptimisticallySubscribed;

    startSubscriptionUpdate(async () => {
      setIsOptimisticallySubscribed(isNextSubscribed);
      const subscriptionResult = await updateCommunitySubscription(isNextSubscribed);
      setSubscriptionError(subscriptionResult.ok ? null : subscriptionResult.error);
    });
  }

  return (
    <div className="relative shrink-0">
      <Button
        variant="secondary"
        size="icon"
        aria-pressed={isOptimisticallySubscribed}
        aria-label={`Subscribe to ${communityName}`}
        onClick={toggleSubscription}
        className="size-[30px] rounded-full bg-control text-secondary focus-visible:ring-neutral-900/60 motion-reduce:transition-none max-md:size-11"
      >
        <SubscriptionPersonIcon isSubscribed={isOptimisticallySubscribed} />
      </Button>

      {subscriptionError && (
        <p
          role="alert"
          className="absolute top-full right-0 z-10 mt-1 w-56 rounded-lg bg-white p-2 text-sm text-red-700 shadow-md"
        >
          {subscriptionError}
        </p>
      )}
    </div>
  );
}

// Lucide's person icons detach the head from the shoulders; the reference uses one continuous outline.
function SubscriptionPersonIcon({ isSubscribed }: { isSubscribed: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-4"
    >
      <path d="M10.4 7.2c.5-.7.7-1.3.7-2a3.35 3.35 0 0 0-6.7 0c0 1.5.6 2.3 1.2 3.1.5.8.1 1.3-.7 1.6-1.7.7-3 1.4-3 2.6 0 1.3 2.6 1.8 6.1 1.8" />
      <path d={isSubscribed ? 'm9.3 11.3 1.5 1.4L14 8.8' : 'M11.8 8.8v5M9.3 11.3h5'} />
    </svg>
  );
}
