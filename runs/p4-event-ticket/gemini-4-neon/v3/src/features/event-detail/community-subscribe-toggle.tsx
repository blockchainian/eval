'use client';

import { UserCheck, UserPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { toggleSubscriptionAction } from '@/features/event-detail/actions';

interface CommunitySubscribeToggleProps {
  communityName: string;
  initialSubscribed: boolean;
}

export function CommunitySubscribeToggle({
  communityName,
  initialSubscribed,
}: CommunitySubscribeToggleProps) {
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
        setErrorMessage(result.error);
      }
    });
  }

  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        aria-pressed={optimisticSubscribed}
        aria-label={
          optimisticSubscribed
            ? `Unsubscribe from ${communityName}`
            : `Subscribe to ${communityName}`
        }
        disabled={isPending}
        onClick={handleToggle}
        className="inline-flex size-8 max-md:size-11 shrink-0 items-center justify-center rounded-full bg-[#e6e8ec] text-[#5c6168] transition-colors hover:bg-[#dcdfe5] hover:text-[#131517] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none disabled:opacity-60"
      >
        {optimisticSubscribed ? (
          <UserCheck className="size-4" strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <UserPlus className="size-4" strokeWidth={1.75} aria-hidden="true" />
        )}
      </button>
      {errorMessage ? (
        <p role="alert" className="mt-1 text-right text-[12px] text-red-600">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
