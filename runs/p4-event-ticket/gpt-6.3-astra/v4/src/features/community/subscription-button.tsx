'use client';

import { BellPlus, BellRing } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { setSubscription } from './actions';

export function SubscriptionButton({ isSubscribed }: { isSubscribed: boolean }) {
  const [subscribed, setOptimisticSubscription] = useOptimistic(isSubscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const label = subscribed ? 'Subscribed' : 'Subscribe';
  const Icon = subscribed ? BellRing : BellPlus;

  function toggleSubscription() {
    setError(null);
    startTransition(async () => {
      setOptimisticSubscription(!subscribed);
      const failure = await setSubscription(!subscribed);
      setError(failure);
    });
  }

  return (
    <>
      <Button
        aria-label={label}
        title={label}
        aria-pressed={subscribed}
        disabled={pending}
        onClick={toggleSubscription}
        size="icon"
        variant="secondary"
        className="size-11 rounded-full md:size-9"
      >
        <Icon size={17} />
      </Button>
      {error && <p role="alert" className="col-span-full text-red-700">{error}</p>}
    </>
  );
}
