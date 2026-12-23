'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { SubscribedPersonIcon, SubscribePersonIcon } from '@/components/icons/event-icons';
import { Button } from '@/components/ui/button';
import { updateCommunitySubscription } from '@/features/community/actions';

interface CommunitySubscriptionToggleProps {
  eventSlug: string;
  communityName: string;
  isSubscribed: boolean;
}

export function CommunitySubscriptionToggle({
  eventSlug,
  communityName,
  isSubscribed,
}: CommunitySubscriptionToggleProps) {
  const [optimisticIsSubscribed, setOptimisticIsSubscribed] = useOptimistic(isSubscribed);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [, startUpdatingSubscription] = useTransition();

  function toggleSubscription() {
    const nextIsSubscribed = !optimisticIsSubscribed;
    setErrorMessage(null);

    startUpdatingSubscription(async () => {
      setOptimisticIsSubscribed(nextIsSubscribed);

      try {
        const updateResult = await updateCommunitySubscription(eventSlug, nextIsSubscribed);
        if (updateResult.status === 'error') {
          setErrorMessage(updateResult.message);
        }
      } catch {
        setErrorMessage('Unable to update your subscription.');
      }
    });
  }

  return (
    <div className="relative">
      <Button
        variant="secondary"
        size="icon"
        className="rounded-full bg-[#ebecee]"
        aria-label={`Subscribe to ${communityName}`}
        aria-pressed={optimisticIsSubscribed}
        onClick={toggleSubscription}
      >
        {optimisticIsSubscribed ? (
          <SubscribedPersonIcon width={14} height={14} />
        ) : (
          <SubscribePersonIcon width={14} height={14} />
        )}
      </Button>

      {errorMessage ? (
        <p
          role="alert"
          className="absolute top-full right-0 z-10 mt-1 w-56 rounded-lg bg-elevated p-2 text-sm text-danger shadow-lg"
        >
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
