'use client';

import { BellPlus, Check } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { updateSubscription } from '@/features/community/actions/update-subscription';
import { cn } from '@/utils/cn';

interface SubscribeButtonProps {
  communityName: string;
  isSubscribed: boolean;
}

export function SubscribeButton({ communityName, isSubscribed }: SubscribeButtonProps) {
  const [optimisticIsSubscribed, setOptimisticIsSubscribed] = useOptimistic(isSubscribed);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function toggleSubscription() {
    const nextIsSubscribed = !optimisticIsSubscribed;
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticIsSubscribed(nextIsSubscribed);
      const result = await updateSubscription(nextIsSubscribed);

      if (result.status === 'error') {
        setErrorMessage(result.message);
      }
    });
  }

  const label = optimisticIsSubscribed
    ? `Subscribed to ${communityName}`
    : `Subscribe to ${communityName}`;

  return (
    <div className="relative shrink-0">
      <Button
        variant={optimisticIsSubscribed ? 'secondary' : 'default'}
        size="icon"
        aria-label={label}
        aria-pressed={optimisticIsSubscribed}
        title={optimisticIsSubscribed ? 'Subscribed' : 'Subscribe'}
        onClick={toggleSubscription}
        className={cn('rounded-full', optimisticIsSubscribed && 'text-secondary')}
      >
        {optimisticIsSubscribed ? (
          <Check className="size-4" aria-hidden="true" />
        ) : (
          <BellPlus className="size-4" aria-hidden="true" />
        )}
      </Button>

      {errorMessage && (
        <p
          role="alert"
          className="absolute top-full right-0 z-10 mt-1 w-56 rounded-lg border border-subtle bg-elevated px-3 py-2 text-xs text-red-700"
        >
          {errorMessage}
        </p>
      )}
    </div>
  );
}
