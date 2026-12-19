'use client';

import { UserCheck, UserPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { saveSubscription } from '@/features/event/actions';

export function SubscribeButton({ subscribed }: { subscribed: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const Icon = optimistic ? UserCheck : UserPlus;

  function toggle() {
    const next = !optimistic;
    setError('');
    startTransition(async () => {
      setOptimistic(next);
      const result = await saveSubscription(next);
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="subscribe-control">
      <button type="button" className="soft-control subscribe-button" aria-label="Subscribe"
        title={optimistic ? 'Unsubscribe' : 'Subscribe'} aria-pressed={optimistic}
        disabled={pending} onClick={toggle}><Icon size={15} /></button>
      {error && <p className="subscribe-error form-error" role="alert">{error}</p>}
    </div>
  );
}
