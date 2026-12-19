'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { UserCheck, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { setSubscription } from './actions';

export function SubscriptionToggle({ subscribed }: { subscribed: boolean }) {
  const [pressed, updatePressed] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const Icon = pressed ? UserCheck : UserPlus;

  return (
    <div className="subscription">
      <Button variant="secondary" size="icon" className="event-control" aria-label="Subscribe" aria-pressed={pressed} disabled={pending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            updatePressed(!pressed);
            setError((await setSubscription(!pressed)).error);
          });
        }}>
        <Icon size={16} aria-hidden="true" />
      </Button>
      {error && <p className="subscription-error" role="alert">{error}</p>}
    </div>
  );
}
