'use client';

import { BellPlus, BellRing } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { setSubscription } from '@/features/event/actions';

export function SubscriptionButton({ subscribed }: { subscribed: boolean }) {
  const [error, setError] = useState('');
  const [optimistic, showSubscription] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const label = optimistic ? 'Subscribed' : 'Subscribe';

  function toggleSubscription() {
    const next = !optimistic;
    setError('');

    startTransition(async () => {
      showSubscription(next);
      const result = await setSubscription(next);

      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="subscription">
      <button
        className="icon-control subscription-control"
        type="button"
        aria-label={label}
        aria-pressed={optimistic}
        title={label}
        disabled={pending}
        onClick={toggleSubscription}
      >
        {optimistic ? <BellRing size={17} aria-hidden="true" /> : <BellPlus size={17} aria-hidden="true" />}
      </button>
      {error && <span className="subscription-error" role="alert">{error}</span>}
    </div>
  );
}
