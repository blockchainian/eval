'use client';

import { Bell, BellRing } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { updateEvent } from './actions';

export function SubscriptionToggle({ subscribed }: { subscribed: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const Icon = optimistic ? BellRing : Bell;

  function toggle() {
    const next = !optimistic;
    setError('');
    startTransition(async () => {
      setOptimistic(next);
      const result = await updateEvent({ kind: 'subscribe', subscribed: next });
      if (result.error) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="subscription">
      <button
        type="button"
        className="icon-control subscription-button"
        title={optimistic ? 'Subscribed' : 'Subscribe'}
        aria-label={optimistic ? 'Subscribed' : 'Subscribe'}
        aria-pressed={optimistic}
        disabled={pending}
        onClick={toggle}
      >
        <Icon size={17} aria-hidden="true" />
      </button>
      {error && <p className="action-error subscription-error" role="alert">{error}</p>}
    </div>
  );
}
