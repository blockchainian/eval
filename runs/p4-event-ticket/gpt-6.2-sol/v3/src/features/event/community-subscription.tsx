'use client';

import { Bell, BellRing } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { mutateEvent } from './actions';

export function CommunitySubscription({ slug, subscribed }: { slug: string; subscribed: boolean }) {
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const label = optimisticSubscribed ? 'Subscribed' : 'Subscribe';
  const Icon = optimisticSubscribed ? BellRing : Bell;

  function toggleSubscription() {
    setError('');
    const next = !optimisticSubscribed;

    startTransition(async () => {
      setOptimisticSubscribed(next);
      try {
        const result = await mutateEvent({ type: 'subscription', slug, subscribed: next });
        if (!result.ok) {
          setError(result.error);
        }
      } catch {
        setError('Could not update your subscription. Please try again.');
      }
    });
  }

  return (
    <div className="relative shrink-0">
      <Button
        variant={optimisticSubscribed ? 'secondary' : 'outline'}
        size="icon"
        className="size-11 rounded-full"
        aria-label={label}
        title={label}
        aria-pressed={optimisticSubscribed}
        disabled={pending}
        onClick={toggleSubscription}
      >
        <Icon aria-hidden="true" size={17} />
      </Button>
      {error && (
        <p role="alert" className="absolute top-full right-0 z-10 mt-1 w-52 rounded-lg border border-[var(--border-subtle)] bg-white p-2 text-xs text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
