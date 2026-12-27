'use client';

import { UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { toggleCommunitySubscriptionAction } from '@/features/event-detail/actions';

export interface SubscribeToggleButtonProps {
  communityName: string;
  initialIsSubscribed: boolean;
}

export function SubscribeToggleButton({
  communityName,
  initialIsSubscribed,
}: SubscribeToggleButtonProps) {
  const [isSubscribed, setIsSubscribed] = useState(initialIsSubscribed);
  const [optimisticIsSubscribed, setOptimisticIsSubscribed] = useOptimistic(isSubscribed);
  const [isPending, startTransition] = useTransition();

  function handleToggleSubscription() {
    const nextIsSubscribed = !optimisticIsSubscribed;

    startTransition(async () => {
      setOptimisticIsSubscribed(nextIsSubscribed);

      const result = await toggleCommunitySubscriptionAction(nextIsSubscribed);

      if (result.ok) {
        setIsSubscribed(result.data?.isSubscribed ?? nextIsSubscribed);
      }
    });
  }

  return (
    <button
      type="button"
      onClick={handleToggleSubscription}
      disabled={isPending}
      aria-pressed={optimisticIsSubscribed}
      aria-label={
        optimisticIsSubscribed
          ? `Unsubscribe from ${communityName}`
          : `Subscribe to ${communityName}`
      }
      className={
        optimisticIsSubscribed
          ? 'inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-[#eeedf1] text-[#5c6168] transition-colors outline-none hover:bg-[#e5e4e9] focus-visible:ring-2 focus-visible:ring-neutral-900/20 disabled:opacity-70 md:size-9'
          : 'inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-[#131517] text-white transition-colors outline-none hover:bg-[#2a2e33] focus-visible:ring-2 focus-visible:ring-neutral-900/20 disabled:opacity-70 md:size-9'
      }
    >
      {optimisticIsSubscribed ? (
        <UserRoundCheck className="size-4" aria-hidden="true" />
      ) : (
        <UserRoundPlus className="size-4" aria-hidden="true" />
      )}
    </button>
  );
}
