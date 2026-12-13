'use client';

import { BellPlus, BellRing } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { changeSubscription } from '@/lib/actions';
import styles from './community.module.css';

export function SubscribeButton({ subscribed }: { subscribed: boolean }) {
  const [selected, setSelected] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(false);
  const label = selected ? 'Subscribed' : 'Subscribe';
  const Icon = selected ? BellRing : BellPlus;

  function toggleSubscription() {
    setError(false);
    startTransition(async () => {
      setSelected(!selected);
      try {
        await changeSubscription(!selected);
      } catch {
        setError(true);
      }
    });
  }

  return (
    <>
      <button type="button" className={styles.subscribe} aria-label={label} title={label} aria-pressed={selected} disabled={pending} onClick={toggleSubscription}>
        <Icon size={16} aria-hidden="true" />
      </button>
      {error && <p role="alert" className={styles.error}>Couldn’t update your subscription. Try again.</p>}
    </>
  );
}
