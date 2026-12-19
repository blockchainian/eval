'use client';

import { UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { updateEvent } from '@/features/event/actions';

export function SubscribeButton({ subscribed }: { subscribed: boolean }) {
  const [pressed, setPressed] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggle() {
    startTransition(async () => {
      setError(null);
      setPressed(!pressed);
      const result = await updateEvent({ kind: 'subscribe', value: !pressed });
      setError(result.error);
    });
  }

  return (
    <div className="subscription">
      <Button variant="secondary" size="icon" className="subscribe-button" aria-label="Subscribe to community"
        aria-pressed={pressed} disabled={pending} onClick={toggle}>
        {pressed ? <UserRoundCheck size={16} /> : <UserRoundPlus size={16} />}
      </Button>
      {error && <p role="alert" className="subscription-error">{error}</p>}
    </div>
  );
}
