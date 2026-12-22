'use client';

import { UserCheck, UserPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { setSubscription } from '@/features/event/mutations';

export function SubscriptionToggle({ slug, subscribed }: { slug: string; subscribed: boolean }) {
  const [optimisticSubscription, showSubscription] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  function toggleSubscription() {
    setError('');
    startTransition(async () => {
      const nextSubscription = !optimisticSubscription;
      showSubscription(nextSubscription);
      const result = await setSubscription(slug, nextSubscription);
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="relative ml-auto shrink-0">
      <button
        type="button"
        className="grid size-11 place-items-center rounded-full bg-[var(--surface-control)] text-[var(--text-secondary)] md:size-8"
        aria-label="Subscribe to community"
        aria-pressed={optimisticSubscription}
        disabled={pending}
        onClick={toggleSubscription}
      >
        {optimisticSubscription ? <UserCheck size={16} aria-hidden /> : <UserPlus size={16} aria-hidden />}
      </button>
      {error && <p role="alert" className="absolute right-0 z-10 mt-2 w-48 rounded-lg bg-white p-2 text-sm text-red-800 shadow">{error}</p>}
    </div>
  );
}
