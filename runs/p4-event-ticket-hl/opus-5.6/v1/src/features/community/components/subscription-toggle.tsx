'use client';

import { UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { updateSubscriptionAction } from '@/features/community/actions';

interface SubscriptionToggleProps {
  eventSlug: string;
  communityName: string;
  isSubscribed: boolean;
}

export function SubscriptionToggle({
  eventSlug,
  communityName,
  isSubscribed,
}: SubscriptionToggleProps) {
  const [optimisticIsSubscribed, setOptimisticIsSubscribed] = useOptimistic(isSubscribed);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [, startSubscriptionTransition] = useTransition();

  function toggleSubscription() {
    const nextIsSubscribed = !optimisticIsSubscribed;
    setErrorMessage(null);

    startSubscriptionTransition(async () => {
      setOptimisticIsSubscribed(nextIsSubscribed);
      const result = await updateSubscriptionAction({
        eventSlug,
        isSubscribed: nextIsSubscribed,
      });

      if (result.status === 'error') {
        setErrorMessage(result.errorMessage);
      }
    });
  }

  const SubscriptionIcon = optimisticIsSubscribed ? UserRoundCheck : UserRoundPlus;

  return (
    <>
      <Button
        variant="soft"
        size="responsiveIcon"
        className="rounded-full lg:rounded-full"
        aria-label={`Subscribe to ${communityName}`}
        aria-pressed={optimisticIsSubscribed}
        onClick={toggleSubscription}
      >
        <SubscriptionIcon aria-hidden className="size-4" />
      </Button>

      {errorMessage && (
        <p role="alert" className="basis-full text-sm text-danger">
          {errorMessage}
        </p>
      )}
    </>
  );
}
