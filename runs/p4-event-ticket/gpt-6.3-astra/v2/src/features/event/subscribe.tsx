'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { Check, Plus } from 'lucide-react';
import { mutateEvent } from './actions';

export function Subscribe({ subscribed }: { subscribed: boolean }) {
  const [active, setActive] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const label = active ? 'Subscribed' : 'Subscribe';

  function toggle() {
    startTransition(async () => {
      setActive(!active);
      const result = await mutateEvent({ type: 'subscribe', subscribed: !active });
      setError(result.error);
    });
  }

  return (
    <div className="ml-auto">
      <button className="subscribe" aria-label={label} title={label} aria-pressed={active}
        onClick={toggle} disabled={pending}>
        {active ? <Check size={19} /> : <Plus size={19} />}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
