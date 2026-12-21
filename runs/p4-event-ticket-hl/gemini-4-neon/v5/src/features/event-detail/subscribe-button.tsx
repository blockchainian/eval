'use client';

import { UserCheck, UserPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { toggleSubscriptionAction } from '@/features/event-detail/actions';

interface SubscribeButtonProps {
  slug: string;
  communityName: string;
  initialSubscribed: boolean;
}

export function SubscribeButton({
  slug,
  communityName,
  initialSubscribed,
}: SubscribeButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(
    initialSubscribed,
    (_current: boolean, next: boolean) => next,
  );

  function handleToggle() {
    const nextValue = !optimisticSubscribed;
    setError(null);

    startTransition(async () => {
      setOptimisticSubscribed(nextValue);
      const result = await toggleSubscriptionAction({
        slug,
        subscribed: nextValue,
      });

      if (!result.ok) {
        setError(result.error ?? 'Failed to update subscription.');
      }
    });
  }

  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        onClick={handleToggle}
        disabled={isPending}
        aria-pressed={optimisticSubscribed}
        aria-label={
          optimisticSubscribed
            ? `Subscribed to ${communityName}`
            : `Subscribe to ${communityName}`
        }
        title={optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full bg-[#e9e8ec] text-[#55585e] transition-colors hover:bg-[#dfdee3] hover:text-[#131517] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 disabled:opacity-60 md:min-h-0 md:min-w-0 md:size-[30px]"
      >
        {optimisticSubscribed ? (
          <UserCheck className="size-[16px] stroke-[1.8]" aria-hidden="true" />
        ) : (
          <UserPlus className="size-[16px] stroke-[1.8]" aria-hidden="true" />
        )}
      </button>

      {error ? (
        <p role="alert" className="mt-1 text-xs text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
