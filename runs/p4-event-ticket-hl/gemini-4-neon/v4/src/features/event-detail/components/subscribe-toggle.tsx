'use client';

import { UserCheck, UserPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { toggleSubscriptionAction } from '@/features/event-detail/actions';

interface SubscribeToggleProps {
  communityName: string;
  initialSubscribed: boolean;
}

export function SubscribeToggle({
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
      const result = await toggleSubscriptionAction(nextValue);
      if (!result.ok) {
        setErrorMessage(result.error ?? 'Unable to update subscription.');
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
        disabled={isPending}
        onClick={handleToggle}
        className={
          optimisticSubscribed
            ? 'min-h-11 min-w-11 rounded-full bg-[#e6e8eb] text-[var(--text-primary)] hover:bg-[#dcdfe3] md:size-8 md:min-h-0 md:min-w-0'
            : 'min-h-11 min-w-11 rounded-full border border-black/[0.12] bg-white text-[var(--text-secondary)] hover:bg-neutral-50 hover:text-[var(--text-primary)] md:size-8 md:min-h-0 md:min-w-0'
        }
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
