'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { setCommunitySubscription } from '@/features/event/actions';

export function SubscribeToggle({ isSubscribed }: { isSubscribed: boolean }) {
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(isSubscribed);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function toggleSubscription() {
    const nextSubscribed = !optimisticSubscribed;
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticSubscribed(nextSubscribed);
      const result = await setCommunitySubscription(nextSubscribed);
      if (!result.ok) {
        setErrorMessage(result.error);
      }
    });
  }

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <Button
        variant="secondary"
        size="sm"
        aria-pressed={optimisticSubscribed}
        aria-busy={isPending}
        onClick={toggleSubscription}
        className="h-11 min-w-11 rounded-full motion-reduce:transition-none md:h-8"
      >
        {optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
      </Button>
      {errorMessage ? (
        <p role="alert" className="text-xs text-red-700">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
