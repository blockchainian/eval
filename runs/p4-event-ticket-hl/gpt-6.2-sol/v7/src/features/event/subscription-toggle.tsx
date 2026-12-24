'use client';

import { UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { setSubscription } from '@/features/event/actions';

export function SubscriptionToggle({ slug, subscribed }: { slug: string; subscribed: boolean }) {
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const SubscriptionIcon = optimisticSubscribed ? UserRoundCheck : UserRoundPlus;

  function toggleSubscription() {
    const nextSubscription = !optimisticSubscribed;
    setError(undefined);
    startTransition(async () => {
      setOptimisticSubscribed(nextSubscription);
      const result = await setSubscription(slug, nextSubscription);
      setError(result.error);
    });
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-label={optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
        aria-pressed={optimisticSubscribed}
        disabled={pending}
        onClick={toggleSubscription}
        className="grid size-11 cursor-pointer place-items-center rounded-full bg-[#e8e9eb] text-[var(--text-secondary)] hover:bg-[#e0e2e5] md:size-[30px]"
      >
        <SubscriptionIcon size={16} aria-hidden="true" />
      </button>
      {error && <p role="alert" className="absolute top-full right-0 z-10 mt-2 w-52 rounded-md bg-white p-2 text-sm text-red-800 shadow">{error}</p>}
    </div>
  );
}
