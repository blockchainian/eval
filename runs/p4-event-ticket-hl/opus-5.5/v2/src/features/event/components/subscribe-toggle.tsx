'use client';

import { Toggle } from '@base-ui/react/toggle';
import { UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { setSubscription } from '@/features/event/actions/event-actions';
import { cn } from '@/utils/cn';

interface SubscribeToggleProps {
  communityName: string;
  isSubscribed: boolean;
}

export function SubscribeToggle({ communityName, isSubscribed }: SubscribeToggleProps) {
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(isSubscribed);
  const [, startTransition] = useTransition();
  const [error, setError] = useState('');

  function changeSubscription(subscribed: boolean) {
    setError('');

    startTransition(async () => {
      setOptimisticSubscribed(subscribed);
      const result = await setSubscription(subscribed);
      if (result.status === 'error') {
        setError(result.message);
      }
    });
  }

  const Icon = optimisticSubscribed ? UserRoundCheck : UserRoundPlus;

  return (
    <div className="relative">
      <Toggle
        pressed={optimisticSubscribed}
        onPressedChange={changeSubscription}
        aria-label={`Subscribe to ${communityName}`}
        title={optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
        className={cn(
          buttonVariants({ variant: 'soft', size: 'icon-compact' }),
          'rounded-full [&_svg]:size-[18px]',
          'data-[pressed]:text-ink',
        )}
      >
        <Icon aria-hidden="true" strokeWidth={1.75} />
      </Toggle>
      {error ? (
        <p role="alert" className="absolute top-full right-0 mt-1 w-48 text-right text-xs text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
