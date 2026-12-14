'use client';

import { UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { setSubscription } from '@/features/event/actions';

export function SubscribeButton({ slug, subscribed }: { slug: string; subscribed: boolean }) {
  const [isSubscribed, showSubscription] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const Icon = isSubscribed ? UserRoundCheck : UserRoundPlus;

  function toggle() {
    const next = !isSubscribed;
    setError(null);

    startTransition(async () => {
      showSubscription(next);
      const result = await setSubscription(slug, next);
      setError(result.error);
    });
  }

  return (
    <div className="subscription">
      <button
        type="button"
        className="subscribe-button"
        aria-label="Subscribe to community"
        aria-pressed={isSubscribed}
        disabled={pending}
        onClick={toggle}
      >
        <Icon size={16} aria-hidden />
      </button>
      {error && <p className="subscription-error" role="alert">{error}</p>}
    </div>
  );
}
