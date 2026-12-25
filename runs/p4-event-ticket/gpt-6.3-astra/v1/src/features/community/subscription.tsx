'use client';

import { Check, Plus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { setSubscription } from './actions';

export function Subscription({ subscribed }: { subscribed: boolean }) {
  const [isSubscribed, showSubscription] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  const label = isSubscribed ? 'Subscribed' : 'Subscribe';
  const Icon = isSubscribed ? Check : Plus;

  function toggleSubscription() {
    setFailed(false);
    startTransition(async () => {
      showSubscription(!isSubscribed);
      try {
        await setSubscription(!isSubscribed);
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <>
      <Button
        size="icon"
        variant={isSubscribed ? 'secondary' : 'default'}
        className="ml-auto rounded-full max-md:size-11"
        aria-label={label}
        title={label}
        aria-pressed={isSubscribed}
        disabled={pending}
        onClick={toggleSubscription}
      >
        <Icon size={18} />
      </Button>
      {failed && <p role="alert" className="w-full">Could not update subscription. Try again.</p>}
    </>
  );
}
