'use client';

import { Check, Plus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { toggleSubscription } from '@/features/event-detail/actions';
import { cn } from '@/utils/cn';

interface CommunitySubscribeButtonProps {
  eventSlug: string;
  communityName: string;
  initialSubscribed: boolean;
}

export function CommunitySubscribeButton({
  eventSlug,
  communityName,
  initialSubscribed,
}: CommunitySubscribeButtonProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [optimisticSubscribed, setOptimisticSubscribed] =
    useOptimistic(initialSubscribed);

  function handleToggle() {
    const nextValue = !optimisticSubscribed;
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticSubscribed(nextValue);

      const result = await toggleSubscription({
        slug: eventSlug,
        subscribed: nextValue,
      });

      if (!result.ok) {
        setErrorMessage(result.error ?? 'Failed to update subscription.');
      }
    });
  }

  const label = optimisticSubscribed
    ? `Subscribed to ${communityName}`
    : `Subscribe to ${communityName}`;

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-pressed={optimisticSubscribed}
        aria-label={label}
        title={optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
        disabled={isPending}
        onClick={handleToggle}
        className={cn(
          'size-11 rounded-full border transition-colors md:size-8',
          optimisticSubscribed
            ? 'border-transparent bg-[var(--text-primary)] text-white hover:bg-neutral-800 hover:text-white'
            : 'border-[var(--border-subtle)] bg-[var(--surface-control)] text-[var(--text-primary)] hover:bg-neutral-200',
        )}
      >
        {optimisticSubscribed ? (
          <Check className="size-4" aria-hidden="true" />
        ) : (
          <Plus className="size-4" aria-hidden="true" />
        )}
      </Button>

      {errorMessage && (
        <span role="alert" className="text-[11px] text-red-700">
          {errorMessage}
        </span>
      )}
    </div>
  );
}
