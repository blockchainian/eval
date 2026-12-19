'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { UserCheck, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toggleSubscriptionAction } from '@/features/event-detail/actions';

interface SubscribeToggleProps {
  slug: string;
  communityName: string;
  initialSubscribed: boolean;
}

export function SubscribeToggle({
  slug,
  communityName,
  initialSubscribed,
}: SubscribeToggleProps) {
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [optimisticSubscribed, setOptimisticSubscribed] =
    useOptimistic(initialSubscribed);

  function handleToggle() {
    const nextValue = !optimisticSubscribed;
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticSubscribed(nextValue);

      const result = await toggleSubscriptionAction({
        slug,
        subscribed: nextValue,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
      }
    });
  }

  return (
    <div className="flex flex-col items-end">
      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-pressed={optimisticSubscribed}
        aria-label={
          optimisticSubscribed
            ? `Subscribed to ${communityName}`
            : `Subscribe to ${communityName}`
        }
        title={optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
        disabled={isPending}
        onClick={handleToggle}
        className="size-11 rounded-full bg-[var(--surface-control)] text-[var(--text-secondary)] hover:bg-[#dfe0e6] hover:text-[var(--text-primary)] md:size-9"
      >
        {optimisticSubscribed ? (
          <UserCheck className="size-4" aria-hidden="true" />
        ) : (
          <UserPlus className="size-4" aria-hidden="true" />
        )}
      </Button>

      {errorMessage ? (
        <p role="alert" className="mt-1 text-xs text-red-700">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
