'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { UserCheck, UserPlus } from 'lucide-react';
import { setSubscription } from '@/features/event/actions';

export function SubscriptionToggle({ subscribed }: { subscribed: boolean }) {
  const [pressed, setPressed] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const Icon = pressed ? UserCheck : UserPlus;

  function toggleSubscription() {
    setError('');
    startTransition(async () => {
      setPressed(!pressed);
      try {
        const result = await setSubscription(!pressed);
        if (!result.ok) {
          setError(result.error);
        }
      } catch {
        setError('Could not update your subscription. Please try again.');
      }
    });
  }

  return (
    <div className="subscription">
      <button
        type="button"
        className="subscribe-button"
        aria-label="Subscribe to this community"
        aria-pressed={pressed}
        disabled={pending}
        onClick={toggleSubscription}
      >
        <Icon size={16} />
      </button>
      {error && <p className="subscription-error" role="alert">{error}</p>}
    </div>
  );
}
