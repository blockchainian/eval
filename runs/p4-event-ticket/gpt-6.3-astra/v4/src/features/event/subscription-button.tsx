'use client';

import { UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { setSubscription } from './actions';

export function SubscriptionButton({ isSubscribed }: { isSubscribed: boolean }) {
  const [isPending, startTransition] = useTransition();
  const [hasSubscription, showSubscription] = useOptimistic(isSubscribed);
  const [error, setError] = useState<string | null>(null);
  const SubscriptionIcon = hasSubscription ? UserRoundCheck : UserRoundPlus;

  function toggleSubscription() {
    startTransition(async () => {
      showSubscription(!hasSubscription);
      try {
        const result = await setSubscription(!hasSubscription);
        setError(result.error);
      } catch {
        setError('Could not update your subscription. Please try again.');
      }
    });
  }

  return (
    <div className="relative ml-auto">
      <button
        className="grid size-11 cursor-pointer place-items-center rounded-full bg-black/4 text-[#5c6168] hover:bg-black/10 md:size-[30px]"
        aria-pressed={hasSubscription}
        aria-label={hasSubscription ? 'Subscribed' : 'Subscribe'}
        disabled={isPending}
        onClick={toggleSubscription}
      >
        <SubscriptionIcon size={16} />
      </button>
      {error && <p role="alert" className="absolute right-0 w-48 rounded bg-white p-2 text-red-800">{error}</p>}
    </div>
  );
}
