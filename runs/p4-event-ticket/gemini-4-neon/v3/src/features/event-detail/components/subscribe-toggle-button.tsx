'use client';

import { Check, Plus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { toggleSubscriptionAction } from '@/features/event-detail/actions';
import { cn } from '@/utils/cn';

interface SubscribeToggleButtonProps {
  slug: string;
  communityName: string;
  initialSubscribed: boolean;
}

export function SubscribeToggleButton({
  slug,
  communityName,
  initialSubscribed,
}: SubscribeToggleButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(
    initialSubscribed,
    (_current: boolean, nextValue: boolean) => nextValue,
  );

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
        variant={optimisticSubscribed ? 'secondary' : 'default'}
        size="icon"
        onClick={handleToggle}
        disabled={isPending}
        aria-pressed={optimisticSubscribed}
        aria-label={
          optimisticSubscribed
            ? `Subscribed to ${communityName}`
            : `Subscribe to ${communityName}`
        }
        title={optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
        className={cn(
          'size-11 rounded-full transition-colors md:size-8',
          optimisticSubscribed
            ? 'bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-neutral-200'
            : 'bg-neutral-900 text-white hover:bg-neutral-800',
        )}
      >
        {optimisticSubscribed ? (
          <Check className="size-4" aria-hidden="true" />
        ) : (
          <Plus className="size-4" aria-hidden="true" />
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
