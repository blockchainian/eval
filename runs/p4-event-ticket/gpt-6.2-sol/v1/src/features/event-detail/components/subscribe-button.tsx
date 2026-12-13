'use client';

import { BellPlus, BellRing } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { updateEvent } from '@/features/event-detail/actions';

export function SubscribeButton({ subscribed }: { subscribed: boolean }) {
  const [pressed, setPressed] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const label = pressed ? 'Subscribed' : 'Subscribe';

  function toggle() {
    setError('');
    startTransition(async () => {
      setPressed(!pressed);
      const result = await updateEvent({ kind: 'subscribe', subscribed: !pressed });
      if (result.error) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="subscribe-control">
      <button type="button" className="quiet-icon subscribe-button" aria-label={label} title={label} aria-pressed={pressed} disabled={pending} onClick={toggle}>
        {pressed ? <BellRing size={17} /> : <BellPlus size={17} />}
      </button>
      {error && <span role="alert" className="subscribe-error">{error}</span>}
    </div>
  );
}
