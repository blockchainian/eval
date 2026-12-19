'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { BellPlus, BellRing } from 'lucide-react';
import { setSubscription } from './actions';

export function Subscription({ subscribed }: { subscribed: boolean }) {
  const [active, setActive] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const label = active ? 'Subscribed' : 'Subscribe';

  function toggle() {
    startTransition(async () => {
      setActive(!active);
      const result = await setSubscription(!active);
      setError(result.error ?? '');
    });
  }

  return (
    <>
      <button aria-pressed={active} title={label} aria-label={label} disabled={pending} onClick={toggle}
        className="ml-auto grid size-9 shrink-0 place-items-center rounded-full border border-black/10 bg-white/60 hover:bg-white">
        {active ? <BellRing size={17} /> : <BellPlus size={17} />}
      </button>
      {error && <p role="alert" className="w-full text-red-700">{error}</p>}
    </>
  );
}
