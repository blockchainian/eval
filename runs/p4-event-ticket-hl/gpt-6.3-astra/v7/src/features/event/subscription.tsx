'use client';

import { UserCheck, UserPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { setSubscription } from './actions';

export function Subscription({ subscribed }: { subscribed: boolean }) {
  const [active, showSubscription] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const Icon = active ? UserCheck : UserPlus;

  function toggleSubscription() {
    startTransition(async () => {
      showSubscription(!active);
      const result = await setSubscription(!active);
      setError(result.error);
    });
  }

  return (
    <div>
      <button
        aria-label={active ? 'Unsubscribe' : 'Subscribe'}
        aria-pressed={active}
        disabled={pending}
        onClick={toggleSubscription}
        className="grid size-11 place-items-center rounded-full bg-black/4 hover:bg-black/10 md:size-[30px]"
      >
        <Icon size={16} />
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
