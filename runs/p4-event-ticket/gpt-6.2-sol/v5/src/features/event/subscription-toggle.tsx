'use client';

import { BellPlus, BellRing } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { setSubscription } from '@/features/event/event-actions';

export function SubscriptionToggle({ slug, isSubscribed }: { slug: string; isSubscribed: boolean }) {
  const [subscribed, showSubscription] = useOptimistic(isSubscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const label = subscribed ? 'Subscribed' : 'Subscribe';

  return (
    <div className="relative">
      <Button
        aria-label={label}
        aria-pressed={subscribed}
        title={label}
        size="icon"
        variant={subscribed ? 'secondary' : 'outline'}
        className="size-11 rounded-full md:size-9"
        disabled={pending}
        onClick={() => {
          startTransition(async () => {
            setError(undefined);
            showSubscription(!subscribed);
            const result = await setSubscription(slug, !subscribed);
            setError(result.error);
          });
        }}
      >
        {subscribed ? <BellRing size={17} aria-hidden="true" /> : <BellPlus size={17} aria-hidden="true" />}
      </Button>
      {error && <p role="alert" className="absolute top-full right-0 z-10 mt-2 w-44 rounded-lg border border-(--border-subtle) bg-white p-2 text-xs text-red-700">{error}</p>}
    </div>
  );
}
