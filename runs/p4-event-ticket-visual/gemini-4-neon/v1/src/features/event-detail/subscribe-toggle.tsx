'use client';

import { UserCheck, UserPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { toggleSubscriptionAction } from '@/features/event-detail/actions';
import { cn } from '@/utils/cn';

interface SubscribeToggleProps {
  eventSlug: string;
  communityName: string;
  initialSubscribed: boolean;
}

export function SubscribeToggle({
  eventSlug,
  communityName,
  initialSubscribed,
}: SubscribeToggleProps) {
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(
    initialSubscribed,
    (_current: boolean, next: boolean) => next,
  );

  function handleToggle() {
    const nextSubscribed = !optimisticSubscribed;
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticSubscribed(nextSubscribed);
      const result = await toggleSubscriptionAction({
        slug: eventSlug,
        subscribed: nextSubscribed,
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
        title={
          optimisticSubscribed
            ? `Subscribed to ${communityName}`
            : `Subscribe to ${communityName}`
        }
        disabled={isPending}
        onClick={handleToggle}
        className={cn(
          'size-11 rounded-full border border-black/[0.05] md:size-9',
          optimisticSubscribed
            ? 'bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-[var(--surface-control-hover)]'
            : 'bg-white text-[var(--text-secondary)] hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)]',
        )}
      >
        {optimisticSubscribed ? (
          <UserCheck className="size-4" aria-hidden="true" />
        ) : (
          <UserPlus className="size-4" aria-hidden="true" />
        )}
      </Button>

      {errorMessage ? (
        <span role="alert" className="mt-1 text-xs text-red-700">
          {errorMessage}
        </span>
      ) : null}
    </div>
  );
}
