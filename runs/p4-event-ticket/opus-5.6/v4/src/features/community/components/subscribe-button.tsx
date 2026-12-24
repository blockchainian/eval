'use client';

import { BellPlus, Check } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { updateCommunitySubscription } from '@/features/community/actions';

interface SubscribeButtonProps {
  communityName: string;
  isSubscribed: boolean;
}

export function SubscribeButton({ communityName, isSubscribed }: SubscribeButtonProps) {
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(isSubscribed);
  const [, startUpdating] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handleToggleSubscription() {
    const nextSubscribed = !optimisticSubscribed;

    setErrorMessage(null);
    startUpdating(async () => {
      setOptimisticSubscribed(nextSubscribed);
      const result = await updateCommunitySubscription(nextSubscribed);
      if (!result.ok) {
        setErrorMessage(result.message);
      }
    });
  }

  return (
    <div className="relative shrink-0">
      <Button
        variant={optimisticSubscribed ? 'secondary' : 'default'}
        size="icon"
        aria-label={`Subscribe to ${communityName}`}
        aria-pressed={optimisticSubscribed}
        title={optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
        onClick={handleToggleSubscription}
        className="rounded-full"
      >
        {optimisticSubscribed ? (
          <Check aria-hidden className="size-4" />
        ) : (
          <BellPlus aria-hidden className="size-4" />
        )}
      </Button>

      {errorMessage && (
        <p
          role="alert"
          className="absolute top-full right-0 z-10 mt-2 w-52 rounded-lg border border-hairline bg-elevated px-3 py-2 text-sm text-red-700"
        >
          {errorMessage}
        </p>
      )}
    </div>
  );
}
