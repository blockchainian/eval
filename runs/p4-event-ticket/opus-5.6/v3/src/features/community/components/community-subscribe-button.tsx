'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { updateCommunitySubscription } from '@/features/community/actions';

interface CommunitySubscribeButtonProps {
  communityName: string;
  isSubscribed: boolean;
}

export function CommunitySubscribeButton({
  communityName,
  isSubscribed,
}: CommunitySubscribeButtonProps) {
  const [isOptimisticallySubscribed, setOptimisticSubscription] = useOptimistic(isSubscribed);
  const [errorMessage, setErrorMessage] = useState<string>();
  const [, startTransition] = useTransition();

  function toggleSubscription() {
    const isNextSubscribed = !isOptimisticallySubscribed;
    setErrorMessage(undefined);

    startTransition(async () => {
      setOptimisticSubscription(isNextSubscribed);

      let failureMessage: string | undefined;
      try {
        const result = await updateCommunitySubscription(isNextSubscribed);
        failureMessage = result.status === 'error' ? result.message : undefined;
      } catch {
        failureMessage = 'Something went wrong. Please try again.';
      }

      startTransition(() => setErrorMessage(failureMessage));
    });
  }

  return (
    <div className="relative shrink-0">
      <Button
        variant="soft"
        size="compact-icon"
        aria-label={`Subscribe to ${communityName}`}
        aria-pressed={isOptimisticallySubscribed}
        onClick={toggleSubscription}
        className="rounded-full bg-neutral-900/5 hover:bg-neutral-900/10"
      >
        <SubscriptionIcon isSubscribed={isOptimisticallySubscribed} />
      </Button>

      {errorMessage && (
        <p
          role="alert"
          className="absolute top-full right-0 z-10 mt-1 w-max max-w-64 rounded-lg bg-elevated px-3 py-2 text-sm text-red-700 shadow-md ring-1 ring-black/5"
        >
          {errorMessage}
        </p>
      )}
    </div>
  );
}

/** Person outline with a check when subscribed and a plus when not. */
function SubscriptionIcon({ isSubscribed }: { isSubscribed: boolean }) {
  return (
    <svg
      aria-hidden
      width={14}
      height={14}
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.3}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8.9 6.7c.9-.7 1.4-1.7 1.4-2.8C10.3 2.1 8.8.8 6.9.8S3.5 2.1 3.5 4.1c0 1 .3 1.7.8 2.3.5.7.2 1.4-.6 1.8C2 9 .8 10.1.8 11.6c0 1.2 1.1 1.6 6 1.6" />
      <path d={isSubscribed ? 'm8.4 10.3 1.5 1.4 3.3-4' : 'M10.7 8.2v5M8.2 10.7h5'} />
    </svg>
  );
}
