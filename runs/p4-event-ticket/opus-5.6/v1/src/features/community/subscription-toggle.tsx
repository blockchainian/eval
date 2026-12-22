'use client';

import { BellPlus, Check } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { ErrorMessage } from '@/components/ui/text-field';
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
  const [, startTransition] = useTransition();

  function toggleSubscription() {
    const nextIsSubscribed = !optimisticIsSubscribed;
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticIsSubscribed(nextIsSubscribed);
      const result = await updateSubscriptionAction({
        eventSlug,
        isSubscribed: nextIsSubscribed,
      });

      if (!result.ok) {
        setErrorMessage(result.errorMessage);
      }
    });
  }

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <Button
        variant={optimisticIsSubscribed ? 'secondary' : 'default'}
        size="icon"
        className="rounded-full"
        aria-label={`Subscribe to ${communityName}`}
        aria-pressed={optimisticIsSubscribed}
        title={optimisticIsSubscribed ? 'Subscribed' : 'Subscribe'}
        onClick={toggleSubscription}
      >
        {optimisticIsSubscribed ? (
          <Check aria-hidden className="size-4" />
        ) : (
          <BellPlus aria-hidden className="size-4" />
        )}
      </Button>

      {errorMessage && <ErrorMessage>{errorMessage}</ErrorMessage>}
    </div>
  );
}
