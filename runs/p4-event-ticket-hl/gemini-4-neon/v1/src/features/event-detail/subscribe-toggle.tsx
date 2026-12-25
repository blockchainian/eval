'use client';

import { UserCheck, UserPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { toggleSubscriptionAction } from '@/features/event-detail/event-actions';
import { cn } from '@/utils/cn';

interface SubscribeToggleProps {
  communityName: string;
  initialSubscribed: boolean;
}

export function SubscribeToggle({
  communityName,
  initialSubscribed,
}: SubscribeToggleProps) {
  const [isSubscribed, setIsSubscribed] = useState(initialSubscribed);
  const [optimisticSubscribed, setOptimisticSubscribed] =
    useOptimistic(isSubscribed);
  const [isPending, startTransition] = useTransition();

  function handleToggleSubscription() {
    const nextSubscribed = !optimisticSubscribed;

    startTransition(async () => {
      setOptimisticSubscribed(nextSubscribed);
      const result = await toggleSubscriptionAction(nextSubscribed);

      if (result.ok) {
        setIsSubscribed(result.isSubscribed);
      }
    });
  }

  return (
    <button
      type="button"
      onClick={handleToggleSubscription}
      disabled={isPending}
      aria-pressed={optimisticSubscribed}
      aria-label={
        optimisticSubscribed
          ? `Subscribed to ${communityName}`
          : `Subscribe to ${communityName}`
      }
      className={cn(
        'flex size-11 shrink-0 items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 disabled:opacity-60 md:size-8',
        optimisticSubscribed
          ? 'bg-[#e9ecef] text-[#131517] hover:bg-[#e1e5e9]'
          : 'bg-[#eeedf1] text-[#5c6168] hover:bg-[#e2e3e8]',
      )}
    >
      {optimisticSubscribed ? (
        <UserCheck className="size-[15px]" aria-hidden="true" />
      ) : (
        <UserPlus className="size-[15px]" aria-hidden="true" />
      )}
    </button>
  );
}
